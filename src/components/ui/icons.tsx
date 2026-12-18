import type { CSSProperties, ComponentType } from 'react';

/**
 * App-wide icon set.
 *
 * Icons come from Phosphor (via @iconify-icons/ph, MIT licensed) and are
 * bundled locally, so there are no runtime network requests and nothing to
 * attribute. Each icon is rendered as a plain inline SVG that inherits
 * `currentColor`, so the existing text-colour and size utility classes keep
 * working exactly as they did with the previous icon library.
 */

interface IconifyIconData {
  width?: number;
  height?: number;
  body: string;
}

export interface IconProps {
  className?: string;
  style?: CSSProperties;
  /** Accessible label. When omitted the icon is treated as decorative. */
  title?: string;
}

export type IconComponent = ComponentType<IconProps>;

function createIcon(data: IconifyIconData): IconComponent {
  const width = data.width ?? 256;
  const height = data.height ?? 256;
  const Icon = ({ className, style, title }: IconProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      width="1em"
      height="1em"
      fill="currentColor"
      className={className}
      style={style}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      dangerouslySetInnerHTML={{ __html: data.body }}
    />
  );
  Icon.displayName = 'Icon';
  return Icon;
}

import activity from '@iconify-icons/ph/activity';
import appleLogo from '@iconify-icons/ph/apple-logo';
import arrowLeft from '@iconify-icons/ph/arrow-left';
import calendar from '@iconify-icons/ph/calendar';
import calendarPlus from '@iconify-icons/ph/calendar-plus';
import caretDown from '@iconify-icons/ph/caret-down';
import chat from '@iconify-icons/ph/chat';
import chatCircle from '@iconify-icons/ph/chat-circle';
import check from '@iconify-icons/ph/check';
import checkCircle from '@iconify-icons/ph/check-circle';
import creditCard from '@iconify-icons/ph/credit-card';
import drop from '@iconify-icons/ph/drop';
import eye from '@iconify-icons/ph/eye';
import eyeSlash from '@iconify-icons/ph/eye-slash';
import fileText from '@iconify-icons/ph/file-text';
import footprints from '@iconify-icons/ph/footprints';
import globe from '@iconify-icons/ph/globe';
import heart from '@iconify-icons/ph/heart';
import heartbeat from '@iconify-icons/ph/heartbeat';
import leaf from '@iconify-icons/ph/leaf';
import lock from '@iconify-icons/ph/lock';
import mapPin from '@iconify-icons/ph/map-pin';
import moon from '@iconify-icons/ph/moon';
import paperPlaneTilt from '@iconify-icons/ph/paper-plane-tilt';
import phone from '@iconify-icons/ph/phone';
import scan from '@iconify-icons/ph/scan';
import signOut from '@iconify-icons/ph/sign-out';
import slidersHorizontal from '@iconify-icons/ph/sliders-horizontal';
import sparkle from '@iconify-icons/ph/sparkle';
import spinner from '@iconify-icons/ph/spinner';
import stethoscope from '@iconify-icons/ph/stethoscope';
import uploadSimple from '@iconify-icons/ph/upload-simple';
import user from '@iconify-icons/ph/user';
import wallet from '@iconify-icons/ph/wallet';
import warningCircle from '@iconify-icons/ph/warning-circle';
import x from '@iconify-icons/ph/x';

// --- Activity & vitals -----------------------------------------------------
export const Activity = createIcon(activity);
export const Heart = createIcon(heart);
export const HeartPulse = createIcon(heartbeat);
export const Droplets = createIcon(drop);
export const Moon = createIcon(moon);
export const Footprints = createIcon(footprints);

// --- Health & care ---------------------------------------------------------
export const Stethoscope = createIcon(stethoscope);
export const Leaf = createIcon(leaf);
export const Apple = createIcon(appleLogo);
export const Sparkles = createIcon(sparkle);
export const FileScan = createIcon(scan);
export const FileText = createIcon(fileText);

// --- Messaging -------------------------------------------------------------
export const MessageSquare = createIcon(chat);
export const MessageCircle = createIcon(chatCircle);
export const Send = createIcon(paperPlaneTilt);

// --- Navigation & controls -------------------------------------------------
export const ArrowLeft = createIcon(arrowLeft);
export const ChevronDown = createIcon(caretDown);
export const SlidersHorizontal = createIcon(slidersHorizontal);
export const X = createIcon(x);
export const Check = createIcon(check);
export const CheckCircle2 = createIcon(checkCircle);

// --- Scheduling & booking --------------------------------------------------
export const CalendarClock = createIcon(calendar);
export const CalendarPlus = createIcon(calendarPlus);
export const MapPin = createIcon(mapPin);
export const Globe = createIcon(globe);
export const Wallet = createIcon(wallet);

// --- Account & auth --------------------------------------------------------
export const AlertCircle = createIcon(warningCircle);
export const Lock = createIcon(lock);
export const Phone = createIcon(phone);
export const User = createIcon(user);
export const CreditCard = createIcon(creditCard);
export const Eye = createIcon(eye);
export const EyeOff = createIcon(eyeSlash);
export const Loader2 = createIcon(spinner);
export const LogOut = createIcon(signOut);
export const Upload = createIcon(uploadSimple);
