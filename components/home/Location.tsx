import { HugeiconsIcon } from "@hugeicons/react";
import { Location01Icon, ComputerVideoCallIcon, TruckDeliveryIcon } from "@hugeicons/core-free-icons";

const CELLS = [
  {
    icon: Location01Icon,
    small: "Visit",
    b: "Frisco, Texas & Oakville, Ontario · by appointment",
    span: "Private studio · +1 (832) 359-9658",
  },
  {
    icon: ComputerVideoCallIcon,
    small: "Anywhere",
    b: "Virtual consultations",
    span: "Video guidance, the same care",
  },
  {
    icon: TruckDeliveryIcon,
    small: "Delivery",
    b: "Worldwide shipping",
    span: "Beauty has no borders",
  },
];

export default function Location() {
  return (
    <div className="wrap section">
      <div className="location2">
        {CELLS.map((c) => (
          <div className="loc-card" key={c.b}>
            <span className="loc-ic" aria-hidden="true">
              <HugeiconsIcon icon={c.icon} size={22} strokeWidth={1.6} />
            </span>
            <div className="loc-tx">
              <small>{c.small}</small>
              <b>{c.b}</b>
              <span>{c.span}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
