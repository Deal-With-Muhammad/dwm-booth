// Accounts in Cloudflare D1 (SQLite). Tables are in migrations/0001_accounts.sql.

import { newUserId, type AccountStore, type AccountUser, type LoginCode } from "./accounts";

// The few D1 types this file needs, so there is no extra dependency.
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
  all<T>(): Promise<{ results: T[] }>;
}
export interface D1 {
  prepare(sql: string): D1Statement;
}

interface UserRow {
  id: string;
  email: string;
  created_at: number;
  last_sign_in_at: number | null;
  plus: number;
  plus_since: number | null;
}

const toUser = (r: UserRow): AccountUser => ({
  id: r.id,
  email: r.email,
  createdAt: r.created_at,
  lastSignInAt: r.last_sign_in_at,
  plus: r.plus === 1,
  plusSince: r.plus_since,
});

const USER = "id, email, created_at, last_sign_in_at, plus, plus_since";

export class D1AccountStore implements AccountStore {
  constructor(private db: D1) {}

  async userById(id: string) {
    const r = await this.db.prepare(`select ${USER} from users where id = ?`).bind(id).first<UserRow>();
    return r ? toUser(r) : null;
  }

  async userByEmail(email: string) {
    const r = await this.db.prepare(`select ${USER} from users where email = ?`).bind(email).first<UserRow>();
    return r ? toUser(r) : null;
  }

  async ensureUser(email: string, now: number, signedIn: boolean) {
    // One statement, so two sign-ins racing each other cannot make two accounts.
    await this.db
      .prepare(
        `insert into users (id, email, created_at, last_sign_in_at)
         values (?, ?, ?, ?)
         on conflict(email) do update set last_sign_in_at = case when ? then ? else users.last_sign_in_at end`,
      )
      .bind(newUserId(), email, now, signedIn ? now : null, signedIn ? 1 : 0, now)
      .run();
    const user = await this.userByEmail(email);
    if (!user) throw new Error("The account could not be read back after being written.");
    return user;
  }

  async setPlus(id: string, plus: boolean, now: number) {
    await this.db
      .prepare(`update users set plus = ?, plus_since = ? where id = ?`)
      .bind(plus ? 1 : 0, plus ? now : null, id)
      .run();
  }

  async listUsers() {
    const { results } = await this.db.prepare(`select ${USER} from users order by created_at desc limit 500`).all<UserRow>();
    return results.map(toUser);
  }

  async getCode(email: string) {
    const r = await this.db
      .prepare(`select code_hash, tries, expires_at, sent_at from login_codes where email = ?`)
      .bind(email)
      .first<{ code_hash: string; tries: number; expires_at: number; sent_at: number }>();
    return r ? { hash: r.code_hash, tries: r.tries, expiresAt: r.expires_at, sentAt: r.sent_at } : null;
  }

  async putCode(email: string, code: LoginCode) {
    await this.db
      .prepare(
        `insert into login_codes (email, code_hash, tries, expires_at, sent_at)
         values (?, ?, ?, ?, ?)
         on conflict(email) do update set code_hash = excluded.code_hash, tries = 0,
           expires_at = excluded.expires_at, sent_at = excluded.sent_at`,
      )
      .bind(email, code.hash, code.tries, code.expiresAt, code.sentAt)
      .run();
  }

  async bumpCodeTries(email: string) {
    await this.db.prepare(`update login_codes set tries = tries + 1 where email = ?`).bind(email).run();
  }

  async deleteCode(email: string) {
    await this.db.prepare(`delete from login_codes where email = ?`).bind(email).run();
  }

  async deleteExpiredCodes(now: number) {
    await this.db.prepare(`delete from login_codes where expires_at <= ?`).bind(now).run();
  }
}

/** The same store, in memory. Used by the tests. */
export class MemoryAccountStore implements AccountStore {
  private users = new Map<string, AccountUser>();
  private codes = new Map<string, LoginCode>();

  async userById(id: string) {
    return [...this.users.values()].find((u) => u.id === id) ?? null;
  }
  async userByEmail(email: string) {
    return this.users.get(email) ?? null;
  }
  async ensureUser(email: string, now: number, signedIn: boolean) {
    const existing = this.users.get(email);
    if (existing) {
      if (signedIn) existing.lastSignInAt = now;
      return existing;
    }
    const user: AccountUser = {
      id: newUserId(),
      email,
      createdAt: now,
      lastSignInAt: signedIn ? now : null,
      plus: false,
      plusSince: null,
    };
    this.users.set(email, user);
    return user;
  }
  async setPlus(id: string, plus: boolean, now: number) {
    const user = await this.userById(id);
    if (user) {
      user.plus = plus;
      user.plusSince = plus ? now : null;
    }
  }
  async listUsers() {
    return [...this.users.values()];
  }
  async getCode(email: string) {
    return this.codes.get(email) ?? null;
  }
  async putCode(email: string, code: LoginCode) {
    this.codes.set(email, { ...code, tries: 0 });
  }
  async bumpCodeTries(email: string) {
    const c = this.codes.get(email);
    if (c) c.tries += 1;
  }
  async deleteCode(email: string) {
    this.codes.delete(email);
  }
  async deleteExpiredCodes(now: number) {
    for (const [email, c] of this.codes) if (c.expiresAt <= now) this.codes.delete(email);
  }
}
