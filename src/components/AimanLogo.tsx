import React from 'react';

interface AimanLogoProps {
  className?: string;
}

/**
 * Hand-crafted calligraphic signature SVG logo for "Aiman Sheikh"
 * matching Seti Astro's tilted yellow-gold handwritten fountain-pen script.
 */
export const AimanLogo: React.FC<AimanLogoProps> = ({ className = 'h-14' }) => {
  return (
    <svg
      viewBox="0 0 240 135"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-auto select-none overflow-visible ${className}`}
      role="img"
      aria-label="Aiman Sheikh signature logo"
    >
      <g
        stroke="#DFC920"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* Upper diagonal script word: "Aiman" */}
        {/* Capital 'A' with tall sweeping apex and long diagonal crossbar */}
        <path
          d="M 48 76 C 46 82, 34 83, 35 72 C 36 55, 58 24, 71 12 C 73 10, 74 12, 72 22 C 69 38, 66 56, 67 68"
          strokeWidth="2.7"
        />
        {/* Sweeping 'A' crossbar extending diagonally right */}
        <path
          d="M 39 54 C 54 46, 76 35, 98 24"
          strokeWidth="2.3"
        />

        {/* Connected cursive 'i' + 'm' + 'a' + 'n' flowing upward at ~-24deg */}
        <path
          d="M 73 59 C 75 52, 77 48, 76 56 C 75 61, 79 61, 83 54 C 86 48, 88 46, 87 54 C 89 47, 94 43, 93 52 C 95 45, 100 41, 100 49 C 100 54, 105 51, 111 43 C 115 38, 110 35, 107 41 C 104 46, 107 50, 113 43 C 115 40, 116 46, 120 43 C 124 39, 127 34, 127 41 C 127 45, 133 41, 142 33"
          strokeWidth="2.5"
        />
        {/* Expressive diagonal slash dot for the 'i' */}
        <path
          d="M 80 35 L 87 28"
          strokeWidth="2.6"
        />

        {/* Lower overlapping diagonal script word: "Sheikh" / "Astro" flow */}
        {/* Tall looping cursive 'S' & intersecting 'h' stem */}
        <path
          d="M 88 64 C 81 58, 70 66, 74 76 C 78 86, 98 88, 95 103 C 92 115, 73 116, 76 104 C 79 94, 100 84, 116 70 C 125 62, 131 48, 128 45 C 125 43, 117 64, 111 94 C 115 84, 123 76, 124 85 C 124 91, 130 89, 136 82"
          strokeWidth="2.7"
        />

        {/* Long dramatic diagonal cross-stroke sweeping across the lower word (signature Seti Astro flourish) */}
        <path
          d="M 78 96 C 106 81, 144 62, 178 44"
          strokeWidth="2.2"
        />

        {/* Flowing 'e' + 'i' + 'k' + 'h' tail trailing upward to the right */}
        <path
          d="M 135 83 C 141 79, 144 73, 140 72 C 135 71, 132 80, 137 84 C 142 87, 148 81, 151 74 C 150 80, 154 82, 160 73 C 166 64, 171 52, 168 50 C 165 49, 159 68, 156 84 C 160 76, 168 68, 164 75 C 161 79, 167 83, 175 76 C 182 69, 188 55, 185 53 C 182 52, 177 68, 175 79 C 179 72, 185 69, 186 75 C 187 79, 196 72, 209 61"
          strokeWidth="2.5"
        />

        {/* Signature descending flourish stroke beneath the 'S/h' */}
        <path
          d="M 88 94 C 98 105, 110 116, 123 125"
          strokeWidth="2.3"
        />

        {/* Slash dot for the second 'i' */}
        <path
          d="M 151 62 L 157 56"
          strokeWidth="2.5"
        />
      </g>
    </svg>
  );
};
