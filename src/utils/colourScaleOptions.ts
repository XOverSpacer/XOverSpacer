export interface ColourScaleType {
  name: string;
  colours: string[];
}

export const DEFAULT_SCALE_NAME = "rocket";

export const COLOUR_SCALE_OPTIONS: ColourScaleType[] = [
  { name: "blues", colours: ["#dbe9f6", "#bad6eb", "#89bedc", "#539ecd", "#2b7bba", "#0b559f"] },
  { name: "blues_d", colours: ["#8abbdb", "#69a6d0", "#4892c6", "#367bac", "#356384", "#344b5b"] },
  { name: "brbg", colours: ["#a16518", "#dbb972", "#f6ecd1", "#d4ede9", "#76c6ba", "#167a72"] },
  { name: "bugn", colours: ["#e2f4f7", "#bde6de", "#84cfb9", "#51b689", "#2c9553", "#05712f"] },
  { name: "bupu", colours: ["#dce9f2", "#b5cce3", "#96acd2", "#8c7dba", "#894da3", "#821580"] },
  { name: "cmrmap", colours: ["#2b2688", "#632aad", "#c4385a", "#f06510", "#e6ad12", "#e6e172"] },
  { name: "gnbu", colours: ["#ddf2d8", "#c2e7c0", "#95d6bb", "#61bdcd", "#3597c4", "#0d6dae"] },
  { name: "greens", colours: ["#e1f3dc", "#bce4b5", "#8ed08b", "#56b567", "#2c944c", "#05712f"] },
  { name: "greens_d", colours: ["#8ccd90", "#6abb78", "#48a961", "#369050", "#357246", "#34523d"] },
  { name: "greys", colours: ["#ededed", "#d1d1d1", "#adadad", "#828282", "#5c5c5c", "#2b2b2b"] },
  { name: "orrd", colours: ["#fee5c3", "#fdcd96", "#fda872", "#f4764f", "#de3f2b", "#b80604"] },
  { name: "oranges", colours: ["#fee3c8", "#fdc692", "#fda057", "#f67824", "#e05206", "#ad3803"] },
  {
    name: "oranges_d",
    colours: ["#f7a05e", "#f2853d", "#ec6b1d", "#cf5813", "#9b4c1d", "#663f28"],
  },
  { name: "prgn", colours: ["#844793", "#bc9eca", "#ebdeec", "#e1f2dd", "#9cd597", "#358e48"] },
  { name: "paired_r", colours: ["#ffff99", "#cab2d6", "#fdbf6f", "#e31a1c", "#33a02c", "#1f78b4"] },
  {
    name: "pastel1_r",
    colours: ["#fddaec", "#e5d8bd", "#ffffcc", "#decbe4", "#ccebc5", "#b3cde3"],
  },
  {
    name: "pastel2_r",
    colours: ["#f1e2cc", "#fff2ae", "#e6f5c9", "#f4cae4", "#cbd5e8", "#fdcdac"],
  },
  { name: "piyg", colours: ["#cf4191", "#eeadd4", "#fbe6f1", "#ebf6db", "#b0dc7d", "#62a32e"] },
  { name: "pubu", colours: ["#e8e4f0", "#c4cbe3", "#91b5d6", "#509ac6", "#1379b5", "#045d92"] },
  { name: "pubugn", colours: ["#e8e0ef", "#c4cbe3", "#8cb5d6", "#4b9ac6", "#11859a", "#016f5f"] },
  { name: "puor", colours: ["#c6690c", "#f9b158", "#fce6c8", "#e1e2ee", "#aba3cd", "#664697"] },
  { name: "purd", colours: ["#e5dcec", "#d1aed4", "#d280bd", "#e4429a", "#d51965", "#9f0245"] },
  { name: "purples", colours: ["#ecebf4", "#d1d2e7", "#afaed4", "#8d89c0", "#705eaa", "#572c92"] },
  {
    name: "purples_d",
    colours: ["#b0aed4", "#9a94c6", "#847bb9", "#6f66a0", "#5b557c", "#474457"],
  },
  { name: "rdbu", colours: ["#c13639", "#f09c7b", "#fbe3d4", "#dbeaf2", "#87beda", "#2f79b5"] },
  { name: "rdgy", colours: ["#c13639", "#f09c7b", "#fee5d6", "#e9e9e9", "#b3b3b3", "#656565"] },
  { name: "rdpu", colours: ["#fdddd9", "#fbbabd", "#f988ad", "#e84a9b", "#bc1085", "#810178"] },
  { name: "rdylbu", colours: ["#e34933", "#fca55d", "#fee99d", "#e9f6e8", "#a3d3e6", "#588cc0"] },
  { name: "rdylgn", colours: ["#e34933", "#fca55d", "#fee999", "#e3f399", "#9dd569", "#39a758"] },
  { name: "reds", colours: ["#fedbcc", "#fcaf93", "#fc8161", "#f44f39", "#d52221", "#aa1016"] },
  { name: "set1_r", colours: ["#f781bf", "#a65628", "#ffff33", "#984ea3", "#4daf4a", "#377eb8"] },
  { name: "set2_r", colours: ["#e5c494", "#ffd92f", "#a6d854", "#e78ac3", "#8da0cb", "#fc8d62"] },
  { name: "set3_r", colours: ["#ccebc5", "#d9d9d9", "#b3de69", "#fdb462", "#fb8072", "#ffffb3"] },
  { name: "spectral", colours: ["#e2514a", "#fca55d", "#fee999", "#edf8a3", "#a2d9a4", "#47a0b3"] },
  { name: "wistia", colours: ["#f3f244", "#ffe216", "#ffc908", "#ffb500", "#ffa400", "#fe9200"] },
  { name: "ylgn", colours: ["#f3fab6", "#ccea9d", "#97d385", "#58b669", "#2c8f4b", "#056c39"] },
  { name: "ylgnbu", colours: ["#e8f6b1", "#b2e1b6", "#65c3bf", "#2ca1c2", "#216daf", "#253997"] },
  { name: "ylorbr", colours: ["#fff4b6", "#feda7e", "#feb23f", "#f4811d", "#d55607", "#a03704"] },
  { name: "afmhot", colours: ["#480000", "#921200", "#da5a00", "#ffa425", "#ffec6d", "#ffffb7"] },
  { name: "autumn", colours: ["#ff2400", "#ff4900", "#ff6d00", "#ff9200", "#ffb600", "#ffdb00"] },
  { name: "binary", colours: ["#dbdbdb", "#b6b6b6", "#929292", "#6d6d6d", "#494949", "#242424"] },
  { name: "bone", colours: ["#201f2c", "#404059", "#5f657f", "#8091a0", "#9fbcbf", "#cee0df"] },
  { name: "brg", colours: ["#4800b7", "#92006d", "#da0025", "#da2500", "#926d00", "#48b700"] },
  { name: "bwr", colours: ["#4848ff", "#9292ff", "#dadaff", "#ffdada", "#ff9292", "#ff4848"] },
  { name: "cividis", colours: ["#213b6e", "#4c556c", "#6c6e72", "#8e8978", "#b1a570", "#d9c55c"] },
  { name: "cool", colours: ["#24dbff", "#49b6ff", "#6d92ff", "#926dff", "#b649ff", "#db24ff"] },
  { name: "coolwarm", colours: ["#6788ee", "#9abbff", "#c9d7f0", "#edd1c2", "#f7a889", "#e26952"] },
  { name: "copper", colours: ["#2c1c12", "#5a3924", "#875536", "#b47249", "#e18e5b", "#ffab6d"] },
  { name: "crest", colours: ["#7dba91", "#59a590", "#40908e", "#287a8c", "#1c6488", "#254b7f"] },
  { name: "crest_r", colours: ["#254b7f", "#1c6488", "#287a8c", "#40908e", "#59a590", "#7dba91"] },
  {
    name: "cubehelix",
    colours: ["#1a2441", "#1b6145", "#697b30", "#c87b7c", "#cda2e0", "#c6e1f1"],
  },
  { name: "flag", colours: ["#fffbee", "#0000ff", "#000008", "#ff1c08", "#ffffff", "#0000ee"] },
  { name: "flare", colours: ["#e98d6b", "#e3685c", "#d14a61", "#b13c6c", "#8f3371", "#6c2b6d"] },
  {
    name: "gist_earth",
    colours: ["#184179", "#30817e", "#419552", "#82a954", "#b9b35f", "#d5b194"],
  },
  {
    name: "gist_gray",
    colours: ["#242424", "#494949", "#6d6d6d", "#929292", "#b6b6b6", "#dbdbdb"],
  },
  {
    name: "gist_heat",
    colours: ["#360000", "#6e0000", "#a30000", "#db2500", "#ff6d00", "#ffb76f"],
  },
  {
    name: "gist_ncar",
    colours: ["#007fff", "#00fc5e", "#84ff0c", "#ffdf00", "#ff2600", "#b044fa"],
  },
  {
    name: "gist_rainbow",
    colours: ["#ff9900", "#9dff00", "#00ff26", "#00ffed", "#004eff", "#7b00ff"],
  },
  {
    name: "gist_stern",
    colours: ["#912448", "#494992", "#6d6dda", "#9292b0", "#b6b617", "#dbdb77"],
  },
  {
    name: "gist_yarg",
    colours: ["#dbdbdb", "#b6b6b6", "#929292", "#6d6d6d", "#494949", "#242424"],
  },
  { name: "gnuplot", colours: ["#6001c6", "#8806f8", "#a71470", "#c13000", "#d75d00", "#eca200"] },
  { name: "gnuplot2", colours: ["#000090", "#1d00ff", "#8d04fb", "#ff4eb1", "#ff9669", "#ffe01f"] },
  { name: "hot", colours: ["#690000", "#ca0000", "#ff2a00", "#ff8b00", "#ffe900", "#ffff71"] },
  { name: "hsv", colours: ["#ffd500", "#4fff00", "#00ff86", "#009eff", "#3700ff", "#ff00ed"] },
  { name: "icefire", colours: ["#55a3cd", "#4954b0", "#282739", "#3b2127", "#9c2f45", "#e96f36"] },
  { name: "inferno", colours: ["#280b53", "#65156e", "#9f2a63", "#d44842", "#f57d15", "#fac228"] },
  { name: "magma", colours: ["#221150", "#5f187f", "#982d80", "#d3436e", "#f8765c", "#febb81"] },
  { name: "mako", colours: ["#2e1e3b", "#413d7b", "#37659e", "#348fa7", "#40b7ad", "#8bdab2"] },
  {
    name: "nipy_spectral",
    colours: ["#1800a7", "#0090dd", "#00a13d", "#00ec00", "#f3e500", "#f90000"],
  },
  { name: "ocean", colours: ["#004a24", "#001249", "#00246d", "#005b92", "#2492b6", "#93c9db"] },
  { name: "pink", colours: ["#7b4e4e", "#ac6f6f", "#c99588", "#d8bf9e", "#e5e1b0", "#f3f3d8"] },
  { name: "plasma", colours: ["#5302a3", "#8b0aa5", "#b83289", "#db5c68", "#f48849", "#febd2a"] },
  { name: "prism", colours: ["#3aef00", "#ff000f", "#42f400", "#ff001e", "#4bfa00", "#ff002c"] },
  { name: "rainbow", colours: ["#386df9", "#12c8e6", "#5af8c8", "#a4f89f", "#ecc86f", "#ff6d38"] },
  { name: "rocket", colours: ["#35193e", "#701f57", "#ad1759", "#e13342", "#f37651", "#f6b48f"] },
  { name: "seismic", colours: ["#0000b1", "#2525ff", "#b5b5ff", "#ffb5b5", "#ff2525", "#c80000"] },
  { name: "spring", colours: ["#ff24db", "#ff49b6", "#ff6d92", "#ff926d", "#ffb649", "#ffdb24"] },
  { name: "summer", colours: ["#249266", "#49a466", "#6db666", "#92c866", "#b6db66", "#dbed66"] },
  { name: "tab10_r", colours: ["#bcbd22", "#7f7f7f", "#8c564b", "#9467bd", "#2ca02c", "#ff7f0e"] },
  { name: "tab20_r", colours: ["#dbdb8d", "#7f7f7f", "#c49c94", "#9467bd", "#98df8a", "#ff7f0e"] },
  { name: "tab20b_r", colours: ["#a55194", "#d6616b", "#e7cb94", "#8c6d31", "#8ca252", "#6b6ecf"] },
  { name: "tab20c_r", colours: ["#969696", "#bcbddc", "#c7e9c0", "#31a354", "#fd8d3c", "#9ecae1"] },
  { name: "terrain", colours: ["#0393f9", "#25d36d", "#b5f08a", "#dad085", "#92735e", "#b7a39f"] },
  { name: "twilight", colours: ["#89adc5", "#5f61b4", "#491564", "#501444", "#a54350", "#ca997c"] },
  {
    name: "twilight_shifted",
    colours: ["#5c359a", "#6989be", "#bccbd1", "#d6c2b6", "#bc6b59", "#7f2350"],
  },
  { name: "viridis", colours: ["#46327e", "#365c8d", "#277f8e", "#1fa187", "#4ac16d", "#a0da39"] },
  { name: "vlag", colours: ["#6e90bf", "#aab8d0", "#e4e5eb", "#f2dfdd", "#d9a6a4", "#c26f6d"] },
  { name: "winter", colours: ["#0024ed", "#0049db", "#006dc8", "#0092b6", "#00b6a4", "#00db92"] },
];

export function getScaleColours(name: string, reversed: boolean): ColourScaleType {
  const scale =
    COLOUR_SCALE_OPTIONS.find((p) => p.name === name) ??
    COLOUR_SCALE_OPTIONS.find((p) => p.name === DEFAULT_SCALE_NAME)!;
  return reversed ? { ...scale, colours: scale.colours.toReversed() } : scale;
}
