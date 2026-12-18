// All positions in metres. These are study groups, not a current floor inventory.
// Only the footprints and identifiers belong to the collision/entry bundle.
export const displayBases = [
  // Marly, river gods and the two winged horses
  ['344c5cd0', -52, -5, -114, 1.52, 1.14],
  ['40b46675', -34, -5, -114, 1.72, 1.75],
  ['556f5c70', -43, -5, -114, 2.96, 1.55],
  ['b1cd021c', -43, -5, -93, 3.04, 1.54],
  ['e091d1ff', -25, -5, -114, 2.02, 1.47],
  ['f7d231fd', -52, -5, -93, 1.95, 0.98],
  ['fe0be7c5', -34, -5, -93, 1.92, 1.06],
  // Themed cross-gallery sculpture study, 403
  ['700acde1', -29, 0, 80, 1.14, 1.17],
  ['f21d998c', -20, 0, 80, 1.17, 1.22],
  ['6af179b9', -11, 0, 80, 1.62, 1.56],
  ['e5dc1871', -59, 0, 81, 1.89, 1.88],
  ['406f98c4', -21, 0, 68, 1.24, 1.12],
  ['da84d976', -11, 0, 68, 1.08, 1.02],
  ['e0440050', -31, 0, 68.8, 2.37, 1.62],
  ['660fb742', -41, 0, 81, 1.25, 1.25],
] as const;
// Facing the central aisle. Leave space around the seated scribe.
export const egyptCases = [
  [278, -35],
  [278, -29],
  [290, -35],
  [290, -29],
] as const;
