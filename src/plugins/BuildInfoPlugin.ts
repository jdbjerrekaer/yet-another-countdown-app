import { registerPlugin } from "@capacitor/core";

export interface BuildInfoPlugin {
  getBuildType(): Promise<{ buildType: "debug" | "release" }>;
  log(input: { message: string; data?: Record<string, unknown> }): Promise<void>;
  /** storefront: App Store country, ISO alpha-3 ("DNK"); device: device region, alpha-2. */
  getRegion(): Promise<{ storefront?: string | null; device?: string | null }>;
}

const BuildInfo = registerPlugin<BuildInfoPlugin>("BuildInfoPlugin");

export default BuildInfo;
