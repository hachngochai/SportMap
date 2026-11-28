import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

export const openFreeMapLiberty = "https://tiles.openfreemap.org/styles/liberty";

const source = "sportmap-vietnam-geography";

// Display anchors at overview zooms. These points are not venues or boundaries.
const labels = [
  { id: "east-sea", name: "Biển Đông (East Sea)", coordinates: [112.7, 13.1] },
  { id: "hoang-sa", name: "Quần đảo Hoàng Sa\n(Việt Nam)", coordinates: [112, 16.5] },
  { id: "truong-sa", name: "Quần đảo Trường Sa\n(Việt Nam)", coordinates: [113.8, 10.45] },
];

const alternateNames = [
  "South China Sea", "Biển Đông", "East Sea", "南海", "南中国海", "南中國海",
  "Paracel Islands", "Quần đảo Hoàng Sa", "西沙群岛", "西沙群島",
  "Spratly Islands", "Quần đảo Trường Sa", "南沙群岛", "南沙群島",
];

const labelFields = ["name:vi", "name_vi", "name", "name_en", "name:latin", "name:nonlatin"];
const alternateLabel: ExpressionSpecification = [
  "any", ...labelFields.map((field): ExpressionSpecification =>
    ["in", ["get", field], ["literal", alternateNames]]),
];

export function vietnamMapStyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map<StyleSpecification["layers"][number]>(layer => {
    if (layer.type !== "symbol" || !layer.layout?.["text-field"]
      || !JSON.stringify(layer.layout["text-field"]).includes('"name_en"')) return layer;
    const text: ExpressionSpecification = [
      "coalesce", ["get", "name:vi"], ["get", "name_vi"],
      ["get", "name:latin"], ["get", "name_en"], ["get", "name"],
    ];
    const isGeographicLabel = layer["source-layer"] === "water_name" || layer["source-layer"] === "place";
    return {
      ...layer,
      layout: { ...layer.layout, "text-field": isGeographicLabel ? ["case", alternateLabel, "", text] : text },
    };
  });

  return {
    ...style,
    sources: {
      ...style.sources,
      [source]: {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: labels.map(({ id, name, coordinates }) => ({
            type: "Feature",
            id,
            properties: { name },
            geometry: { type: "Point", coordinates },
          })),
        },
      },
    },
    layers: [...layers, {
      id: source,
      type: "symbol",
      source,
      minzoom: 3,
      maxzoom: 10,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 7, 16],
        "text-line-height": 1.1,
        "text-max-width": 22,
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": "#123452",
        "text-halo-color": "#f8fcff",
        "text-halo-width": 1.6,
      },
    }],
  };
}
