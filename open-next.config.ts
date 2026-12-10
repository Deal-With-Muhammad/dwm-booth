import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Every page here is built ahead of time, so they are served straight from assets.
export default defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache });
