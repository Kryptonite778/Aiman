import React, { useState } from 'react';
import { Aperture, Compass, Cpu, Layers } from 'lucide-react';

interface OpticalRig {
  id: string;
  name: string;
  role: string;
  focalLength: string;
  focalRatio: string;
  imageScale: string;
  fieldOfView: string;
  sensor: string;
  mount: string;
  filters: string;
  description: string;
}

const OPTICAL_RIGS: OpticalRig[] = [
  {
    id: 'deep-field-triplet',
    name: 'Takahashi TOA-130NFB Deep-Field Rig',
    role: 'High-Resolution Planetary Nebulae & Galactic Cores',
    focalLength: '1000mm',
    focalRatio: 'f/7.7',
    imageScale: '0.78″ / pixel',
    fieldOfView: '2.06° × 1.37°',
    sensor: 'ZWO ASI6200MM Pro (IMX455 Full-Frame Mono)',
    mount: '10Micron GM2000 HPS II Absolute Encoder',
    filters: 'Chroma 3nm Ha, OIII, SII + Tru-Balance LRGB',
    description:
      'Air-spaced ortho-apochromatic triplet with 4-inch focuser and full-frame flattener, delivering diffraction-limited pinpoint stars to the extreme corners of a 36×24mm sensor.',
  },
  {
    id: 'widefield-petzval',
    name: 'William Optics RedCat 71 WIFD Petzval',
    role: 'Wide-Field Molecular Cloud Complexes & Supernova Loops',
    focalLength: '350mm',
    focalRatio: 'f/4.9',
    imageScale: '2.21″ / pixel',
    fieldOfView: '5.88° × 3.92°',
    sensor: 'ZWO ASI2600MM Pro (IMX571 APS-C 16-bit)',
    mount: 'ZWO AM5 Strain-Wave Harmonic Equatorial',
    filters: 'Antlia 3nm Pro Narrowband + UV/IR Cut',
    description:
      'Four-element Petzval flat-field design requiring zero backfocus spacing calculation, engineered for portable airline deployment to Bortle 1 high-altitude desert plateaus.',
  },
  {
    id: 'fast-hyperbolic',
    name: 'SharpStar 15028HNT Carbon Hyperbolic Astrograph',
    role: 'Ultra-Faint IFN Dust & Dark Barnard Nebulae',
    focalLength: '420mm',
    focalRatio: 'f/2.8',
    imageScale: '2.89″ / pixel',
    fieldOfView: '4.91° × 3.27°',
    sensor: 'ZWO ASI2400MC Pro Full-Frame Color',
    mount: 'iOptron CEM70G Center-Balanced Equatorial',
    filters: 'IDAS NBZ Dual-Band & Baader Clear Optical Window',
    description:
      'At f/2.8, photon collection occurs nearly four times faster than conventional refractors, revealing ghostly Integrated Flux Nebulae floating above the Galactic plane in a single dark moonless night.',
  },
];

export const ObservatorySection: React.FC<{
  onFilterByOptics: (telescopeName: string) => void;
}> = ({ onFilterByOptics }) => {
  const [selectedRigId, setSelectedRigId] = useState<string>(OPTICAL_RIGS[0].id);

  return (
    <section
      id="observatory"
      className="max-w-[1380px] mx-auto px-6 py-16 border-t border-[#1E202B]"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#E2A857] mb-2">
            <span>02. OPTICAL INSTRUMENTATION</span>
            <span aria-hidden="true">·</span>
            <span>CALIBRATED ASTROGRAPHS &amp; SENSORS</span>
          </div>
          <h2
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F4F6]"
            style={{ textWrap: 'balance' }}
          >
            Observatory Optical Trains
          </h2>
        </div>

        <p className="text-sm text-[#9BA1B0] max-w-md">
          Select an optical assembly below to inspect its pixel scale, field-of-view geometry, or
          filter the photostream by plates captured with that instrument.
        </p>
      </div>

      {/* 3-Column Optical Train Cards (Single-level elevation, no nested cards within cards) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {OPTICAL_RIGS.map((rig, idx) => {
          const isSelected = rig.id === selectedRigId;
          return (
            <div
              key={rig.id}
              onClick={() => setSelectedRigId(rig.id)}
              className={`rounded-2xl p-6 bg-[#0B0C11] border transition-colors cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'border-[#E2A857]'
                  : 'border-[#1E202B] hover:border-[#2E3244]'
              }`}
            >
              <div>
                {/* Clean unboxed numerical index & specifications */}
                <div className="flex items-center justify-between text-xs font-mono-tabular text-[#9BA1B0] mb-3">
                  <span className="text-[#E2A857]">0{idx + 1}. OPTICAL RIG</span>
                  <span>
                    {rig.focalLength} · {rig.focalRatio}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-[#F4F4F6] mb-1.5">{rig.name}</h3>

                <p className="text-xs font-mono-tabular text-[#38BDF8] mb-4">{rig.role}</p>

                <p className="text-sm text-[#9BA1B0] leading-relaxed mb-6">{rig.description}</p>
              </div>

              <div>
                {/* Unboxed Hairline-Divided Telemetry List */}
                <dl className="pt-4 border-t border-[#1A1C26] space-y-2.5 text-xs font-mono-tabular">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#63697A] flex items-center gap-1.5">
                      <Aperture className="w-3.5 h-3.5 text-[#E2A857]" />
                      <span>Resolution Scale</span>
                    </dt>
                    <dd className="text-[#F4F4F6]">{rig.imageScale}</dd>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#63697A] flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Field of View</span>
                    </dt>
                    <dd className="text-[#F4F4F6]">{rig.fieldOfView}</dd>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#63697A] flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#9BA1B0]" />
                      <span>CMOS Sensor</span>
                    </dt>
                    <dd className="text-[#9BA1B0] truncate max-w-[190px]">{rig.sensor}</dd>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#63697A] flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#9BA1B0]" />
                      <span>Filter Wheel</span>
                    </dt>
                    <dd className="text-[#9BA1B0] truncate max-w-[190px]">{rig.filters}</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const shortKeyword = rig.name.split(' ')[0];
                    onFilterByOptics(shortKeyword);
                  }}
                  className="mt-5 w-full py-2 px-3 rounded-lg bg-[#13151F] hover:bg-[#1B1E2C] border border-[#232634] text-xs font-medium text-[#F4F4F6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Filter Plates by {rig.name.split(' ')[0]} Optics
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
