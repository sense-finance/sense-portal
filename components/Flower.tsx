// unique, deterministic svg representation of each (maturity date, target) tuple
// inspired by: https://shirleywu.studio/filmflowers/
// Archived for now

// /** @jsxImportSource theme-ui */
// import { Flex, jsx } from "theme-ui";
// import { useRef, useEffect } from "react";
// import * as d3 from "d3";
// import times from "lodash/times";

// export const useD3 = (renderChartFn, dependencies) => {
//   const ref = useRef();

//   useEffect(() => {
//     renderChartFn(d3.select(ref.current));
//     // eslint-disable-next-line
//     return () => {};
//   }, dependencies);
//   return ref;
// };

// const petalPath = ["M", "0 0", "C", "-15 -10", "-15 -40", "0 -25", "C", "15 -40", "15 -10", "0 0"].join(" ");

// const petalSize = 10;

// export default function Flower({ zeros, slug }) {
//   const ref = useD3(
//     (svg) => {
//       const apyMinMax = d3.extent(availableZeros, (d) => d.apy);
//       const numPetalScale = d3.scaleQuantize().domain(apyMinMax).range([3, 6, 9, 12, 15, 18]);

//       const zero = zeros.find((zero) => zero.slug === slug);

//       const numPetals = numPetalScale(zero.apy);

//       const data = {
//         petSize: 0.75,
//         petals: times(numPetals, (i) => ({
//           angle: (360 * i) / numPetals,
//           petalPath,
//         })),
//       };

//       const flowers = svg
//         .select(".plot-area")
//         .selectAll("g")
//         .data([data])
//         .enter()
//         .append("g")
//         .attr("transform", (d, i) => `translate(50, 25)scale(${d.petSize})`);

//       flowers
//         .selectAll("path")
//         .data((d) => d.petals)
//         .enter()
//         .append("path")
//         .attr("d", (d) => d.petalPath)
//         .attr("transform", (d) => `rotate(${d.angle})`)
//         .attr("fill", "transparent")
//         .attr("stroke", (d, i) => d3.interpolateRainbow(d.angle / 360))
//         .attr("stroke-width", 2);
//     },
//     [zeros.length]
//   );
//   return (
//     <Flex sx={{ alignItems: "center" }}>
//       <svg ref={ref as any} sx={{ height: "5.0rem" }}>
//         <g className="plot-area" />
//       </svg>
//     </Flex>
//   );
// }

export default function () {
  console.log("Flower unimplemented");
}
