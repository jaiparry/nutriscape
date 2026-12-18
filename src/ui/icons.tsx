/** Minimal stroke icons drawn in SVG, so the app has no icon-font dependency. */
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from '../theme/theme.ts';

export type IconName =
  | 'today' | 'trends' | 'plus' | 'learn' | 'you' | 'camera' | 'barcode' | 'search' | 'type'
  | 'left' | 'right' | 'close' | 'star' | 'starFill' | 'trash' | 'check' | 'pill' | 'drop' | 'info' | 'edit' | 'down' | 'up' | 'flash' | 'minus' | 'image' | 'sparkle';

export function Icon({ name, size = 22, color = C.text, strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const body = (() => {
    switch (name) {
      case 'today': return <><Circle cx="12" cy="12" r="4" {...p} /><Path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" {...p} /></>;
      case 'trends': return <Path d="M3 20h18M5 16l4-5 4 3 6-8" {...p} />;
      case 'plus': return <Path d="M12 5v14M5 12h14" {...p} />;
      case 'learn': return <Path d="M12 4l9 4.5-9 4.5-9-4.5L12 4zM6.5 10.8V15c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.2" {...p} />;
      case 'you': return <><Circle cx="12" cy="8" r="3.6" {...p} /><Path d="M4.5 20c1.2-3.6 4-5.3 7.5-5.3s6.3 1.7 7.5 5.3" {...p} /></>;
      case 'camera': return <><Path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z" {...p} /><Circle cx="12" cy="13.2" r="3.4" {...p} /></>;
      case 'barcode': return <Path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12" {...p} />;
      case 'search': return <><Circle cx="10.5" cy="10.5" r="6" {...p} /><Path d="M15 15l5 5" {...p} /></>;
      case 'type': return <Path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" {...p} />;
      case 'left': return <Path d="M15 5l-7 7 7 7" {...p} />;
      case 'right': return <Path d="M9 5l7 7-7 7" {...p} />;
      case 'down': return <Path d="M5 9l7 7 7-7" {...p} />;
      case 'up': return <Path d="M5 15l7-7 7 7" {...p} />;
      case 'close': return <Path d="M6 6l12 12M18 6L6 18" {...p} />;
      case 'star': return <Path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" {...p} />;
      case 'starFill': return <Path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" {...p} fill={color} />;
      case 'trash': return <Path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" {...p} />;
      case 'check': return <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />;
      case 'pill': return <><Rect x="3" y="8.5" width="18" height="7" rx="3.5" {...p} transform="rotate(-35 12 12)" /><Path d="M9.7 8.8l4.6 6.4" {...p} /></>;
      case 'drop': return <Path d="M12 3.5s6 6.4 6 10.6a6 6 0 01-12 0C6 9.9 12 3.5 12 3.5z" {...p} />;
      case 'info': return <><Circle cx="12" cy="12" r="9" {...p} /><Path d="M12 11v5.5M12 7.6v.2" {...p} /></>;
      case 'edit': return <Path d="M4 20h4L19 9l-4-4L4 16v4z" {...p} />;
      case 'minus': return <Path d="M5 12h14" {...p} />;
      case 'image': return <><Rect x="3.5" y="5" width="17" height="14" rx="2.5" {...p} /><Circle cx="9" cy="10" r="1.6" {...p} /><Path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4" {...p} /></>;
      case 'sparkle': return <Path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" {...p} />;
      case 'flash': return <Path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" {...p} />;
    }
  })();
  return <Svg width={size} height={size} viewBox="0 0 24 24">{body}</Svg>;
}
