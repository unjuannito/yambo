import type { SubsidyLogo } from "~/services/subsidyService";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";

interface SubsidyLogosProps {
    logos: SubsidyLogo[];
    className?: string;
    /** Tamaño de los logos: "sm" (listados) o "lg" (destacados de ficha de proyecto). */
    size?: "sm" | "lg";
}

/** Logos de apoyo elegidos para una ubicación de la subvención. */
export default function SubsidyLogos({ logos, className, size = "sm" }: SubsidyLogosProps) {
    const shown = logos.filter((logo) => logo.imageUrl);
    if (shown.length === 0) return null;
    const large = size === "lg";
    return (
        <ul className={`flex flex-wrap items-center gap-4 ${className ?? ""}`} aria-label="Logos de apoyo">
            {shown.map((logo) => (
                <li key={logo.id} className="flex items-center justify-center bg-white rounded-xl border border-gray-100 shadow-sm px-3 py-2">
                    <ResponsiveImage
                        src={logo.imageUrl!}
                        alt={logo.alt}
                        sizes={large ? "180px" : "140px"}
                        maxWidth={large ? 480 : 320}
                        className={`w-auto object-contain ${large ? "h-14 max-w-[180px]" : "h-10 max-w-[140px]"}`}
                    />
                </li>
            ))}
        </ul>
    );
}
