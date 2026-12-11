/** The F.o.X fox, redrawn as SVG from design/logo/Cinehouse/light.png. Inherits colour from currentColor. */
export function FoxMark({ className = "", strokeWidth = 22, title }: { className?: string; strokeWidth?: number; title?: string }) {
  return (
    <svg
      viewBox="600 510 730 630"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M628 538C700 532 790 560 790 650C790 700 745 735 745 795C745 830 765 855 792 868"/>
      <path d="M628 538C668 548 675 610 675 645C675 700 630 720 630 785C630 860 675 888 725 888C748 888 770 884 790 878"/>
      <path d="M792 868C805 838 840 816 885 816H1000C1075 816 1105 690 1115 652L1162 724H1210L1232 757L1305 780L1282 816H1235C1205 822 1100 855 1068 980C1060 1010 1045 1020 1045 1040C1045 1100 1060 1115 1070 1118H1022L1000 1040L1022 935"/>
      <path d="M1160 850C1165 900 1140 950 1085 970"/>
      <path d="M1140 940V1040C1140 1100 1155 1115 1165 1118H1115L1093 1040V980"/>
      <path d="M885 978H1005"/>
      <path d="M790 880L788 912C788 990 720 1018 700 1025V1118H745C745 1075 780 1045 830 1022C860 1005 882 980 882 935"/>
      <path d="M838 1020V1118H882C875 1095 875 1060 905 1030C918 1015 925 1000 925 988"/>
    </svg>
  );
}
