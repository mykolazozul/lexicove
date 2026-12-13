import type { ReactNode } from 'react'

/**
 * Pictures for Town: every square of the board and every event card has its own little
 * illustration, drawn in one style (bold colours, a dark outline, a soft highlight), so the board
 * reads at a glance and the cards look like real cards.
 */
const O = '#2a2540'
const line = { stroke: O, strokeWidth: 1.3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
const shine = (d: string) => <path d={d} fill="#fff" opacity="0.45" />

const ART: Record<string, ReactNode> = {
  // ---------- Corners and special squares ----------
  start: (
    <>
      <path d="M8 34 V6" {...line} fill="none" strokeWidth="1.8" />
      <path d="M8 7 H30 L26 13 L30 19 H8 Z" fill="#ef4444" {...line} />
      <path d="M8 7 H15 V13 H8 Z M15 13 H22 V19 H15 Z M22 7 H28 L26 13 H22 Z" fill="#fff" opacity="0.9" />
      <ellipse cx="8" cy="34.5" rx="5" ry="1.6" fill={O} opacity="0.25" />
      <path d="M18 27 H32 M28 23 L32 27 L28 31" {...line} fill="none" stroke="#16a34a" strokeWidth="2.6" />
    </>
  ),
  rest: (
    <>
      <circle cx="29" cy="12" r="7" fill="#5cbf6a" {...line} />
      <path d="M29 19 V27" {...line} fill="none" />
      <rect x="6" y="20" width="20" height="3.5" rx="1.5" fill="#c98a5a" {...line} />
      <rect x="6" y="25" width="20" height="3" rx="1.2" fill="#b07445" {...line} />
      <path d="M8 28 V33 M24 28 V33" {...line} fill="none" strokeWidth="1.8" />
      <ellipse cx="17" cy="34" rx="13" ry="1.6" fill={O} opacity="0.2" />
      {shine('M25 9 Q28 7 31 9 Q28 9 25 11 Z')}
    </>
  ),
  treasury: (
    <>
      <path d="M6 17 Q6 8 20 8 Q34 8 34 17 Z" fill="#b45309" {...line} />
      <rect x="6" y="17" width="28" height="15" rx="1.5" fill="#d97706" {...line} />
      <path d="M6 17 H34 M14 8.5 V32 M26 8.5 V32" {...line} fill="none" stroke="#7c2d12" />
      <rect x="17" y="15" width="6" height="7" rx="1.2" fill="#fde047" {...line} />
      <circle cx="11" cy="6" r="3" fill="#fde047" {...line} />
      <circle cx="29" cy="5" r="2.4" fill="#fde047" {...line} />
      {shine('M9 12 Q13 9.5 18 9.5 Q12 11 9 14 Z')}
    </>
  ),
  jam: (
    <>
      <rect x="3" y="20" width="16" height="9" rx="3" fill="#3b82f6" {...line} />
      <rect x="6" y="16" width="9" height="5" rx="1.5" fill="#bfdbfe" {...line} />
      <rect x="20" y="22" width="16" height="9" rx="3" fill="#f59e0b" {...line} />
      <rect x="24" y="18" width="9" height="5" rx="1.5" fill="#fef3c7" {...line} />
      <circle cx="7" cy="29.5" r="2.2" fill={O} />
      <circle cx="15" cy="29.5" r="2.2" fill={O} />
      <circle cx="24" cy="31.5" r="2.2" fill={O} />
      <circle cx="32" cy="31.5" r="2.2" fill={O} />
      <path d="M17 3 L22 3 L25 14 H14 Z" fill="#f97316" {...line} />
      <path d="M15.6 8 H23.4" stroke="#fff" strokeWidth="2" />
    </>
  ),
  post: (
    <>
      <rect x="5" y="10" width="30" height="21" rx="2" fill="#fef3c7" {...line} />
      <path d="M5 11 L20 22 L35 11" {...line} fill="none" />
      <path d="M5 31 L16 20 M35 31 L24 20" {...line} fill="none" opacity="0.6" />
      <circle cx="29" cy="9" r="5" fill="#ef4444" {...line} />
      <path d="M26.8 9 L28.6 10.8 L31.6 7.6" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
  fair: (
    <>
      <path d="M4 18 L20 5 L36 18 Z" fill="#ef4444" {...line} />
      <path d="M12 11.6 L16 18 M20 5 V18 M28 11.6 L24 18" stroke="#fff" strokeWidth="2.6" />
      <path d="M4 18 L20 5 L36 18 Z" fill="none" {...line} />
      <rect x="7" y="18" width="26" height="15" fill="#fde68a" {...line} />
      <path d="M15 33 Q20 23 25 33 Z" fill="#7c2d12" {...line} />
      <path d="M20 5 V1.5 L25 3 L20 4.5" fill="#22c55e" {...line} />
      <circle cx="11" cy="24" r="1.6" fill="#ef4444" />
      <circle cx="29" cy="24" r="1.6" fill="#3b82f6" />
    </>
  ),
  tax: (
    <>
      <path d="M14 7 H26 L23 12 Q33 17 33 25 Q33 33 20 33 Q7 33 7 25 Q7 17 17 12 Z" fill="#a3a3a3" {...line} />
      <path d="M17 12 H23" {...line} />
      <text x="20" y="28" textAnchor="middle" fontSize="11" fontWeight="900" fill={O} fontFamily="system-ui">%</text>
      {shine('M11 20 Q13 15 18 14 Q14 18 12 23 Z')}
    </>
  ),
  toll: (
    <>
      <rect x="4" y="16" width="5" height="18" rx="1" fill="#64748b" {...line} />
      <path d="M8 17 L36 12 L36 16 L8 21 Z" fill="#fff" {...line} />
      <path d="M13 16.2 L15 20 M20 15 L22 18.8 M27 13.7 L29 17.5" stroke="#ef4444" strokeWidth="2.6" />
      <circle cx="6.5" cy="15" r="3" fill="#ef4444" {...line} />
      <circle cx="27" cy="28" r="5" fill="#fde047" {...line} />
      <text x="27" y="31" textAnchor="middle" fontSize="7" fontWeight="900" fill="#a16207">75</text>
    </>
  ),
  station: (
    <>
      <rect x="6" y="6" width="28" height="22" rx="6" fill="#ef4444" {...line} />
      <rect x="10" y="10" width="20" height="8" rx="2" fill="#bfdbfe" {...line} />
      <circle cx="12" cy="23" r="2" fill="#fde047" {...line} />
      <circle cx="28" cy="23" r="2" fill="#fde047" {...line} />
      <path d="M11 28 L7 34 M29 28 L33 34 M5 34 H35" {...line} fill="none" strokeWidth="1.8" />
      {shine('M9 8.5 Q14 7 20 7.5 Q13 9 10 12 Z')}
    </>
  ),
  port: (
    <>
      <path d="M2 29 Q6 27 10 29 T18 29 T26 29 T34 29 T40 29 V36 H2 Z" fill="#38bdf8" {...line} />
      <path d="M7 24 H33 L29 30 H11 Z" fill="#f8fafc" {...line} />
      <rect x="12" y="16" width="14" height="8" rx="1" fill="#ef4444" {...line} />
      <rect x="20" y="10" width="4" height="6" fill="#1e293b" {...line} />
      <circle cx="16" cy="20" r="1.3" fill="#fff" />
      <circle cx="21" cy="20" r="1.3" fill="#fff" />
      <path d="M24 6 Q27 4 26 2" stroke="#cbd5e1" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
  // ---------- Bakeries ----------
  bakery1: (
    <>
      <path d="M5 24 Q4 12 20 11 Q36 12 35 24 Q35 30 20 30 Q5 30 5 24 Z" fill="#e0a15e" {...line} />
      <path d="M12 15 L15 22 M19 13.5 L21 21 M26 15 L25.5 22" stroke="#8a4f1f" strokeWidth="1.8" strokeLinecap="round" />
      {shine('M9 17 Q14 13 21 13 Q13 16 10 21 Z')}
      <ellipse cx="20" cy="33" rx="14" ry="1.8" fill={O} opacity="0.2" />
    </>
  ),
  bakery2: (
    <>
      <rect x="7" y="20" width="26" height="12" rx="2" fill="#f9a8d4" {...line} />
      <rect x="10" y="12" width="20" height="9" rx="2" fill="#fbcfe8" {...line} />
      <path d="M7 24 Q10 27 13 24 Q16 27 20 24 Q24 27 27 24 Q30 27 33 24" stroke="#fff" strokeWidth="1.8" fill="none" />
      <path d="M20 12 V7" {...line} fill="none" />
      <path d="M20 3 Q22.5 6 20 7 Q17.5 6 20 3 Z" fill="#fb923c" {...line} />
      <circle cx="14" cy="11" r="2" fill="#ef4444" {...line} />
      <circle cx="26" cy="11" r="2" fill="#ef4444" {...line} />
    </>
  ),
  // ---------- Waterfront ----------
  embankment1: (
    <>
      <path d="M2 27 Q6 25 10 27 T18 27 T26 27 T34 27 T40 27 V36 H2 Z" fill="#38bdf8" {...line} />
      <rect x="3" y="20" width="22" height="3" fill="#a16207" {...line} />
      <path d="M6 23 V31 M14 23 V31 M22 23 V31" {...line} fill="none" strokeWidth="1.8" stroke="#713f12" />
      <path d="M24 26 H37 L34 31 H27 Z" fill="#f97316" {...line} />
      <path d="M30 26 V14 L36 24 Z" fill="#fff" {...line} />
    </>
  ),
  embankment2: (
    <>
      <path d="M0 22 Q8 18 16 22 T32 22 T48 22 V40 H0 Z" fill="#38bdf8" {...line} />
      <path d="M0 30 H40" stroke="#0ea5e9" strokeWidth="1.6" strokeDasharray="4 3" />
      <rect x="6" y="9" width="3" height="13" fill="#64748b" {...line} />
      <circle cx="7.5" cy="8" r="3" fill="#fde047" {...line} />
      <rect x="24" y="12" width="12" height="10" fill="#fef3c7" {...line} />
      <path d="M22.5 12 L30 6 L37.5 12 Z" fill="#ef4444" {...line} />
    </>
  ),
  embankment3: (
    <>
      <path d="M14 34 L16.5 10 H23.5 L26 34 Z" fill="#fff" {...line} />
      <path d="M15.4 20 H24.6 M14.6 27 H25.4" stroke="#ef4444" strokeWidth="3.2" />
      <rect x="15" y="5" width="10" height="6" rx="1" fill="#fde047" {...line} />
      <path d="M14 5 L20 1 L26 5 Z" fill="#ef4444" {...line} />
      <path d="M26 7 L38 3 V11 Z M14 7 L2 3 V11 Z" fill="#fde047" opacity="0.6" />
      <path d="M8 34 H32" {...line} />
    </>
  ),
  // ---------- Market ----------
  market1: (
    <>
      <path d="M5 22 Q5 34 20 34 Q35 34 35 22 Z" fill="#a16207" {...line} />
      <circle cx="13" cy="18" r="6" fill="#ef4444" {...line} />
      <path d="M13 12 Q14 9 16 9" stroke="#16a34a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M22 22 Q24 8 30 10 Q33 13 28 22 Z" fill="#f97316" {...line} />
      <path d="M29 10 L31 6 M30 10 L33 8" stroke="#16a34a" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="20" cy="21" rx="4" ry="3.4" fill="#84cc16" {...line} />
      {shine('M10 15 Q12 13 14 13 Q11.5 15 11 17 Z')}
    </>
  ),
  market2: (
    <>
      <path d="M12 34 L14 22 H26 L28 34 Z" fill="#a78bfa" {...line} />
      <path d="M20 22 V12 M16 22 L12 14 M24 22 L28 13" stroke="#16a34a" strokeWidth="1.8" fill="none" />
      <circle cx="20" cy="9" r="4.4" fill="#f43f5e" {...line} />
      <circle cx="11" cy="12" r="3.8" fill="#facc15" {...line} />
      <circle cx="29" cy="11" r="3.8" fill="#fb923c" {...line} />
      <circle cx="20" cy="9" r="1.5" fill="#fde047" />
      <circle cx="11" cy="12" r="1.2" fill="#b45309" />
      <circle cx="29" cy="11" r="1.2" fill="#b45309" />
    </>
  ),
  market3: (
    <>
      <path d="M3 16 Q20 2 37 16 Z" fill="#e0679a" {...line} />
      <rect x="5" y="16" width="30" height="17" fill="#fdf2f8" {...line} />
      <path d="M11 33 V22 Q11 19 14 19 Q17 19 17 22 V33 M23 33 V22 Q23 19 26 19 Q29 19 29 22 V33" fill="#fbcfe8" {...line} />
      <circle cx="20" cy="11" r="2.4" fill="#fff" {...line} />
    </>
  ),
  // ---------- Park ----------
  park1: (
    <>
      <path d="M18 34 V20 H22 V34 Z" fill="#92400e" {...line} />
      <path d="M20 4 Q31 4 32 13 Q37 17 32 22 Q29 27 20 25 Q11 27 8 22 Q3 17 8 13 Q9 4 20 4 Z" fill="#22c55e" {...line} />
      <circle cx="14" cy="15" r="2" fill="#92400e" {...line} />
      <circle cx="25" cy="12" r="2" fill="#92400e" {...line} />
      <circle cx="26" cy="20" r="2" fill="#92400e" {...line} />
      {shine('M12 9 Q16 6 21 6 Q15 8 13 12 Z')}
    </>
  ),
  park2: (
    <>
      <ellipse cx="20" cy="26" rx="17" ry="8" fill="#38bdf8" {...line} />
      <ellipse cx="20" cy="26" rx="11" ry="4" fill="#7dd3fc" opacity="0.7" />
      <path d="M19 23 Q16 23 16 20 Q16 15 21 15 Q25 15 24 19 L27 18 L25 21 Q24 23 19 23 Z" fill="#fde047" {...line} />
      <circle cx="21.5" cy="17.5" r="0.9" fill={O} />
      <path d="M5 18 Q6 10 8 18 M33 18 Q34 9 36 18" stroke="#16a34a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  ),
  // ---------- Tech park ----------
  tech1: (
    <>
      <path d="M8 14 Q8 10 13 10 H27 Q32 10 32 14 L35 26 Q36 31 31 31 Q28 31 26 27 H14 Q12 31 9 31 Q4 31 5 26 Z" fill="#8b7cf6" {...line} />
      <path d="M12 16 V22 M9 19 H15" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="27" cy="17" r="1.8" fill="#fde047" />
      <circle cx="30" cy="20.5" r="1.8" fill="#22c55e" />
      <circle cx="24" cy="20.5" r="1.8" fill="#ef4444" />
      {shine('M10 12 Q15 11 20 11 Q14 13 11 16 Z')}
    </>
  ),
  tech2: (
    <>
      <path d="M15 4 H25 M17 4 V15 L8 31 Q7 34 10 34 H30 Q33 34 32 31 L23 15 V4" fill="#e0f2fe" {...line} />
      <path d="M12.5 24 H27.5 L31 31 Q32 33 30 33 H10 Q8 33 9 31 Z" fill="#22c55e" />
      <circle cx="16" cy="28" r="1.5" fill="#fff" />
      <circle cx="22" cy="26" r="1" fill="#fff" />
      <circle cx="25" cy="29.5" r="1.3" fill="#fff" />
      <path d="M17 4 V15 L8 31 Q7 34 10 34 H30 Q33 34 32 31 L23 15 V4" fill="none" {...line} />
    </>
  ),
  // ---------- Old town ----------
  oldtown1: (
    <>
      <rect x="4" y="16" width="32" height="18" fill="#fde68a" {...line} />
      <path d="M2 16 L20 6 L38 16 Z" fill="#e8a33d" {...line} />
      <path d="M9 34 V22 M15 34 V22 M25 34 V22 M31 34 V22" {...line} stroke="#b45309" />
      <circle cx="20" cy="12" r="2.6" fill="#fff" {...line} />
      <path d="M17 34 V26 Q20 23 23 26 V34" fill="#92400e" {...line} />
    </>
  ),
  oldtown2: (
    <>
      <rect x="12" y="10" width="16" height="24" fill="#d6b48a" {...line} />
      <path d="M10 10 L20 2 L30 10 Z" fill="#7c2d12" {...line} />
      <circle cx="20" cy="18" r="5.4" fill="#fff" {...line} />
      <path d="M20 15 V18 L22.4 19.4" {...line} fill="none" />
      <rect x="17" y="27" width="6" height="7" rx="3" fill="#7c2d12" {...line} />
    </>
  ),
  oldtown3: (
    <>
      <path d="M5 10 Q12 6 19 10 V20 Q19 29 12 30 Q5 29 5 20 Z" fill="#fde047" {...line} />
      <path d="M21 13 Q28 9 35 13 V23 Q35 32 28 33 Q21 32 21 23 Z" fill="#60a5fa" {...line} />
      <circle cx="9.5" cy="16" r="1.3" fill={O} />
      <circle cx="14.5" cy="16" r="1.3" fill={O} />
      <path d="M9 22 Q12 25 15 22" {...line} fill="none" />
      <circle cx="25.5" cy="19" r="1.3" fill={O} />
      <circle cx="30.5" cy="19" r="1.3" fill={O} />
      <path d="M25 27 Q28 24 31 27" {...line} fill="none" />
    </>
  ),
  // ---------- Hills ----------
  hills1: (
    <>
      <path d="M0 34 Q10 18 22 22 Q32 14 40 22 V40 H0 Z" fill="#4ade80" {...line} />
      <rect x="12" y="13" width="16" height="11" fill="#fff" {...line} />
      <path d="M10 13 L20 5 L30 13 Z" fill="#e2574c" {...line} />
      <rect x="15" y="16" width="4" height="4" fill="#7dd3fc" {...line} />
      <rect x="22" y="17" width="4" height="7" fill="#92400e" {...line} />
      <circle cx="34" cy="7" r="3.6" fill="#fde047" />
    </>
  ),
  hills2: (
    <>
      <path d="M0 34 Q12 22 20 26 Q30 20 40 28 V40 H0 Z" fill="#4ade80" {...line} />
      <rect x="11" y="18" width="18" height="10" fill="#e5e7eb" {...line} />
      <path d="M9 18 Q20 2 31 18 Z" fill="#cbd5e1" {...line} />
      <path d="M21 14 L33 6" stroke={O} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M21 14 L33 6" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M5 6 L6 8 L8 8.5 L6 9 L5 11 L4 9 L2 8.5 L4 8 Z" fill="#fde047" />
      <path d="M35 14 L35.7 15.3 L37 15.7 L35.7 16 L35 17.4 L34.3 16 L33 15.7 L34.3 15.3 Z" fill="#fde047" />
    </>
  ),

  // ---------- Event cards ----------
  bonus: (
    <>
      <rect x="6" y="14" width="28" height="18" rx="2" fill="#86efac" {...line} />
      <circle cx="20" cy="23" r="5" fill="#22c55e" {...line} />
      <text x="20" y="26" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">150</text>
      <path d="M12 14 L20 6 L28 14" fill="none" {...line} />
      <path d="M17 6 L23 6 L20 2 Z" fill="#ef4444" {...line} />
    </>
  ),
  lottery: (
    <>
      <path d="M5 12 H35 V17 Q32 17 32 20 Q32 23 35 23 V28 H5 V23 Q8 23 8 20 Q8 17 5 17 Z" fill="#fde047" {...line} />
      <path d="M13 12 V28" stroke={O} strokeWidth="1.2" strokeDasharray="2 2" />
      <path d="M24 16 L25.3 18.6 L28 19 L26 20.9 L26.5 23.6 L24 22.3 L21.5 23.6 L22 20.9 L20 19 L22.7 18.6 Z" fill="#ef4444" {...line} />
    </>
  ),
  refund: (
    <>
      <path d="M20 4 Q12 15 12 21 Q12 28 20 28 Q28 28 28 21 Q28 15 20 4 Z" fill="#fde047" {...line} />
      <path d="M17 21 Q17 25 20 25" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <circle cx="31" cy="30" r="5" fill="#22c55e" {...line} />
      <path d="M29 30 H33 M31 28 V32" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  birthday: (
    <>
      <rect x="7" y="20" width="26" height="13" rx="2" fill="#f9a8d4" {...line} />
      <path d="M7 24 Q10 27 13 24 Q16 27 20 24 Q24 27 27 24 Q30 27 33 24" stroke="#fff" strokeWidth="1.8" fill="none" />
      <path d="M13 20 V13 M20 20 V11 M27 20 V13" {...line} fill="none" stroke="#3b82f6" strokeWidth="2" />
      <path d="M13 8 Q15 11 13 12 Q11 11 13 8 Z M20 6 Q22 9 20 10 Q18 9 20 6 Z M27 8 Q29 11 27 12 Q25 11 27 8 Z" fill="#fb923c" />
    </>
  ),
  fine: (
    <>
      <rect x="8" y="5" width="24" height="30" rx="2" fill="#fff" {...line} />
      <path d="M12 12 H28 M12 17 H24 M12 22 H26" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="25" cy="28" r="5" fill="none" stroke="#ef4444" strokeWidth="2" />
      <path d="M22 28 H28" stroke="#ef4444" strokeWidth="2" />
    </>
  ),
  doctor: (
    <>
      <rect x="6" y="12" width="28" height="20" rx="3" fill="#fff" {...line} />
      <path d="M15 12 V8 Q15 6 17 6 H23 Q25 6 25 8 V12" fill="none" {...line} />
      <path d="M17.5 17 H22.5 V20 H25.5 V25 H22.5 V28 H17.5 V25 H14.5 V20 H17.5 Z" fill="#ef4444" {...line} />
    </>
  ),
  parking: (
    <>
      <rect x="8" y="5" width="24" height="24" rx="4" fill="#3b82f6" {...line} />
      <text x="20" y="24" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff" fontFamily="system-ui">P</text>
      <path d="M20 29 V36" {...line} strokeWidth="2.2" />
    </>
  ),
  toStart: (
    <>
      <rect x="4" y="16" width="32" height="12" rx="4" fill="#facc15" {...line} />
      <path d="M10 16 L13 9 H27 L30 16" fill="#fef9c3" {...line} />
      <rect x="15" y="5" width="10" height="4" rx="1" fill={O} />
      <text x="20" y="8.2" textAnchor="middle" fontSize="3.2" fontWeight="900" fill="#facc15">TAXI</text>
      <circle cx="11" cy="28" r="3" fill={O} />
      <circle cx="29" cy="28" r="3" fill={O} />
    </>
  ),
  back3: (
    <>
      <path d="M20 6 Q8 6 7 17 H33 Q32 6 20 6 Z" fill="#3b82f6" {...line} />
      <path d="M20 17 V30 Q20 33 17 33 Q14 33 14 30" fill="none" {...line} strokeWidth="1.8" />
      <path d="M10 17 Q12 15 14 17 Q16 15 18 17 M22 17 Q24 15 26 17 Q28 15 30 17" stroke="#fff" strokeWidth="1.2" fill="none" />
      <path d="M36 28 H26 M30 24 L26 28 L30 32" stroke="#ef4444" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  treat: (
    <>
      <path d="M12 18 L20 36 L28 18 Z" fill="#e0a15e" {...line} />
      <path d="M14 22 L24 18 M16 27 L26 22 M18 31 L24 28" stroke="#a16207" strokeWidth="1" />
      <circle cx="16" cy="15" r="5" fill="#f9a8d4" {...line} />
      <circle cx="24" cy="15" r="5" fill="#fef3c7" {...line} />
      <circle cx="20" cy="9" r="5" fill="#a78bfa" {...line} />
      <circle cx="21" cy="4.5" r="1.8" fill="#ef4444" {...line} />
    </>
  ),
  repairs: (
    <>
      <path d="M8 30 L22 16" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
      <path d="M8 30 L22 16" stroke={O} strokeWidth="1" strokeLinecap="round" opacity="0" />
      <path d="M19 11 L26 6 L31 11 L26 18 Z" fill="#94a3b8" {...line} />
      <path d="M26 30 L34 22 Q36 18 33 16 L30 19 L28 17 L31 14 Q28 11 24 14 Q22 17 24 20 L18 26" fill="#f59e0b" {...line} />
    </>
  ),
  pass: (
    <>
      <rect x="5" y="10" width="30" height="20" rx="3" fill="#a78bfa" {...line} />
      <circle cx="14" cy="20" r="4.5" fill="#fff" {...line} />
      <path d="M21 17 H30 M21 21 H28 M21 25 H26" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 20 L13.6 21.6 L16.4 18.6" stroke="#22c55e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
  nearestStation: (
    <>
      <path d="M2 31 H38" stroke={O} strokeWidth="1.6" />
      <path d="M4 34 H36" stroke={O} strokeWidth="1" strokeDasharray="3 2" />
      <rect x="6" y="12" width="22" height="17" rx="4" fill="#3b82f6" {...line} />
      <path d="M28 18 H33 Q36 18 36 22 V29 H28 Z" fill="#60a5fa" {...line} />
      <rect x="10" y="15" width="6" height="5" rx="1" fill="#bfdbfe" {...line} />
      <rect x="18" y="15" width="6" height="5" rx="1" fill="#bfdbfe" {...line} />
      <circle cx="11" cy="29.5" r="2.4" fill={O} />
      <circle cx="23" cy="29.5" r="2.4" fill={O} />
      <circle cx="32" cy="29.5" r="2.4" fill={O} />
      <path d="M10 8 Q12 5 10 3" stroke="#cbd5e1" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
}
// The rest point at an existing picture.
ART.toHills = ART.hills2
ART.toPark = ART.park1
ART.jamCard = ART.jam

/** A square's or a card's picture (by its id); `card` picks the card set's own art. */
export function TownArt({ id, className }: { id: string; className?: string }) {
  const art = ART[id]
  if (!art) return null
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      {art}
    </svg>
  )
}
