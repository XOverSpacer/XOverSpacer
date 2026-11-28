export const HELP = {
  // sections
  quickStart: "quick-start",
  keyTerms: "key-terms",
  projects: "projects",
  import: "import",
  workspace: "workspace",
  selecting: "selecting",
  spacers: "spacers",
  sequence: "sequence",
  export: "export",
  shortcuts: "shortcuts",
  troubleshooting: "troubleshooting",
  examples: "examples",
  about: "about",

  // subheadings
  example_sq: "example-square",
  example_hc: "example-honeycomb",
  import_errors: "import-errors",
  saving: "saving",
  topBar: "top-bar",
  threeDLayers: "3d-layers",
  xoverSlices: "xover-slices",
  sequenceErrors: "sequence-errors",
  exportCsv: "staple-csv",
  selecting3d: "selecting-3d",
  selecting2d: "selecting-2d",
  threeDView: "3d-view",
  twoDView: "2d-view",
  spacerInput: "count-or-sequence",
  spacerScaffold: "scaffold-crossovers",
} as const;

export type HelpSectionId = (typeof HELP)[keyof typeof HELP];
