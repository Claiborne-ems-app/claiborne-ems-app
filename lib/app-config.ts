export const appConfig = {
  appName: "Claiborne EMS Protocols",
  protocolName: "Claiborne County EMS Protocols",
  protocolVersion: "October 2026",
  protocolLastUpdated: "October 2026",
  appVersion: "2.35.0",
  // Presentation-only release; the clinical PDF bytes and QA snapshot are unchanged.
  clinicalSourceAppVersion: "2.34.0",
  betaStatus: "Protocol reference",
  betaNotice: "Verify clinical decisions against the current approved protocol manual. Use only within your credentialed scope and follow Medical Control requirements.",
} as const;
