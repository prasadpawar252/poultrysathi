import { Art } from './art';
export const Logo = ({ className = '' }: { className?: string }) => <span className={`inline-flex items-center gap-2 font-display text-xl font-bold text-brand-text ${className}`}><Art name="hen" className="size-10 !rounded-xl" />PoultrySaathi</span>;
