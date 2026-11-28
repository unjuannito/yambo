import { subsidyLogoUrl, type SubsidyLogo } from "~/services/subsidyService";

interface SubsidyLogosProps {
    logos: SubsidyLogo[];
    className?: string;
}

/**
 * Logos de apoyo elegidos para una ubicación de la subvención.
 * Los PNG se sirven en `/api/public/subsidy-logos/:id`.
 */
export default function SubsidyLogos({ logos, className }: SubsidyLogosProps) {
    if (logos.length === 0) return null;
    return (
        <ul className={`flex flex-wrap items-center gap-4 ${className ?? ""}`} aria-label="Logos de apoyo">
            {logos.map((logo) => (
                <li key={logo.id} className="flex items-center justify-center bg-white rounded-xl border border-gray-100 shadow-sm px-3 py-2">
                    <img
                        src={subsidyLogoUrl(logo.id)}
                        alt={logo.alt}
                        loading="lazy"
                        className="h-10 w-auto max-w-[140px] object-contain"
                    />
                </li>
            ))}
        </ul>
    );
}
