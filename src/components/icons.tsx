// Simple line icons.
type P = { size?: number };
const svg = (d: React.ReactNode) =>
  function Icon({ size = 20 }: P) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {d}
      </svg>
    );
  };

export const IconCards = svg(<><rect x="3" y="6" width="14" height="14" rx="2" /><path d="M7 3h12a2 2 0 0 1 2 2v12" /></>);
export const IconQuiz = svg(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14" /><path d="M12 17.5h.01" /></>);
export const IconClock = svg(<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9 2h6" /></>);
export const IconNotes = svg(<><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h7M9 16h7" /></>);
export const IconPen = svg(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>);
export const IconSteps = svg(<><path d="M4 18h5v-5h5V8h6" /><path d="M17 5l3 3-3 3" /></>);
export const IconChart = svg(<><path d="M4 20V4M4 20h16" /><path d="M8 15l4-4 3 3 5-6" /></>);
export const IconFlame = svg(<path d="M12 21c4 0 7-2.7 7-6.5 0-4-3-6-4-9.5-1.5 1.5-2 3-2 4.5C11 8 9.5 6 9 3c-2.5 2.5-4 6-4 9 0 5 3 9 7 9z" />);
export const IconSun = svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>);
export const IconMoon = svg(<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />);
export const IconOut = svg(<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />);
export const IconArrow = svg(<path d="M5 12h14M13 6l6 6-6 6" />);
export const IconFlag = svg(<><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>);
export const IconCheck = svg(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const IconBook = svg(<><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5" /></>);
export const IconCalc = svg(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01" /></>);
