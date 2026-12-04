export const BTN_BASE =
  'inline-flex items-center justify-center gap-2 px-4 py-[9px] rounded-[8px] border border-transparent font-bold text-[13px] leading-[1.4] transition-[background,box-shadow,border-color] duration-200 whitespace-nowrap !no-underline disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';

export const BTN_PRIMARY =
  `${BTN_BASE} bg-[#1a6fe0] text-white shadow-[0_4px_12px_rgba(26,111,224,0.28)] hover:bg-[#1259b8]`;

export const BTN_SECONDARY =
  `${BTN_BASE} bg-white text-[#1b2124] !border-[#cddae1] hover:bg-[#ebf2f5]`;

export const BTN_GHOST =
  `${BTN_BASE} bg-transparent text-[#4d595e] hover:bg-[#ebf2f5] hover:text-[#1b2124]`;

export const BTN_DANGER =
  `${BTN_BASE} bg-[#b4232a] text-white hover:bg-[#8f1b21]`;

export const BTN_SM = '!px-2.5 !py-[5px] !text-[12px]';
export const BTN_ICON = '!p-[7px] !rounded-[8px]';

export function btnClass(variant = 'secondary', { sm = false, icon = false, loading = false, extra = '' } = {}) {
  const base =
    variant === 'primary'
      ? BTN_PRIMARY
      : variant === 'danger'
      ? BTN_DANGER
      : variant === 'ghost'
      ? BTN_GHOST
      : BTN_SECONDARY;
  const loadCls = loading
    ? variant === 'secondary' || variant === 'ghost'
      ? 'btn-loading btn-loading-dark'
      : 'btn-loading'
    : '';
  return [base, sm ? BTN_SM : '', icon ? BTN_ICON : '', loadCls, extra].filter(Boolean).join(' ');
}

export const INPUT_CLS =
  'w-full px-3 py-2.5 border border-[#c3d1d8] rounded-[8px] bg-white transition-[border-color,box-shadow] duration-200 min-h-[40px] placeholder:text-[#7a8b93] hover:border-[#9fb3bd] focus:outline-none focus:border-[#3385f0] focus:shadow-[0_0_0_3px_rgba(51,133,240,0.25)] disabled:bg-[#ebf2f5] disabled:text-[#4d595e] aria-[invalid=true]:border-[#e5484d] aria-[invalid=true]:focus:shadow-[0_0_0_3px_rgba(229,72,77,0.2)]';

export const SELECT_CLS =
  'w-full px-3 py-2.5 border border-[#c3d1d8] rounded-[8px] bg-white transition-[border-color,box-shadow] duration-200 min-h-[40px] hover:border-[#9fb3bd] focus:outline-none focus:border-[#3385f0] focus:shadow-[0_0_0_3px_rgba(51,133,240,0.25)] disabled:bg-[#ebf2f5] disabled:text-[#4d595e] aria-[invalid=true]:border-[#e5484d] aria-[invalid=true]:focus:shadow-[0_0_0_3px_rgba(229,72,77,0.2)]';

export const TABLE_CLS = 'w-full border-collapse';
export const TH_CLS =
  'text-left text-[12px] font-bold text-[#4d595e] bg-[#ebf2f5] px-4 py-2.5 whitespace-nowrap tracking-[0.02em] first:pl-[22px] last:pr-[22px]';
export const TD_CLS =
  'px-4 py-3 border-b border-[#edf2f5] align-middle first:pl-[22px] last:pr-[22px]';
export const TBODY_TR_CLS = 'hover:bg-[#f8fbfc] last:[&_td]:border-b-0';

export const GRID_2 = 'grid gap-5 grid-cols-1 sm:grid-cols-2';
export const GRID_3 = 'grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
export const GRID_4 = 'grid gap-5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4';
export const GRID_6 = 'grid gap-5 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6';
export const GRID_21 = 'grid gap-5 grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]';
export const GRID_12 = 'grid gap-5 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]';

export const TONE_MAP = {
  blue: 'bg-[#e6f0fe] text-[#1a6fe0]',
  purple: 'bg-[#efeaff] text-[#5a3fd6]',
  green: 'bg-[#e1f5ec] text-[#0b7a50]',
  orange: 'bg-[#fff3d6] text-[#7d5200]',
  red: 'bg-[#fdeaea] text-[#b4232a]',
  teal: 'bg-[#dff5f7] text-[#0c6f7b]',
};

export const KV_CLS =
  'grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-x-3.5 gap-y-2 text-[13px] [&_dt]:text-[#4d595e] [&_dt]:font-semibold [&_dd]:m-0 [&_dd]:font-semibold [&_dd]:break-words';

export const LIST_CLS =
  'list-none m-0 p-0 [&>li]:flex [&>li]:items-center [&>li]:gap-3 [&>li]:py-3 [&>li]:border-b [&>li]:border-[#edf2f5] [&>li:first-child]:pt-0 [&>li:last-child]:border-b-0 [&>li:last-child]:pb-0';
