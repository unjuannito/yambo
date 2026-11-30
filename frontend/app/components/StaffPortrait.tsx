import { useTranslation } from "react-i18next";
import ElephantAvatar from "~/components/ElephantAvatar";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";
import type { VariantWidth } from "~/utils/imageVariants";
import type { StaffVisual } from "~/types/userType";

interface StaffPortraitProps {
    /** Semilla del elefante por defecto: el id de la persona. */
    seed: string;
    name: string;
    visual: StaffVisual;
    /** Tamaños de la foto, como el atributo `sizes` de HTML. */
    sizes: string;
    maxWidth?: VariantWidth;
    className?: string;
}

/**
 * Imagen rectangular de las tarjetas: la foto con el elefante en una esquina, o el elefante solo.
 * El distintivo queda dentro de la imagen, así que no tapa el nombre ni las acciones de la tarjeta.
 */
export function StaffPortrait({ seed, name, visual, sizes, maxWidth, className = "" }: StaffPortraitProps) {
    const { t } = useTranslation();
    if (!visual.photo) {
        return <ElephantAvatar seed={seed} config={visual.avatar} title={name} className={`w-full h-full ${className}`} />;
    }
    return (
        <div className={`relative w-full h-full ${className}`}>
            <ResponsiveImage src={visual.photo} alt={name} className="w-full h-full object-cover" sizes={sizes} maxWidth={maxWidth} />
            <div className="absolute bottom-2 right-2 w-[28%] max-w-16 aspect-square rounded-full overflow-hidden ring-2 ring-white shadow-md">
                <ElephantAvatar seed={seed} config={visual.avatar} title={t("staffVisual.elephantOf", { name })} className="w-full h-full" />
            </div>
        </div>
    );
}

interface StaffBubbleProps {
    seed: string;
    name: string;
    /** null o ausente: cuenta sin perfil de equipo, se muestra su inicial. */
    visual?: StaffVisual | null;
    /** Tamaño del círculo, p. ej. "w-11 h-11". */
    sizeClassName: string;
    /** Ancho de la foto en pantalla, p. ej. "44px". */
    sizes: string;
    /** Clases del disco con la inicial (color de fondo y de texto). */
    initialClassName?: string;
}

/**
 * Avatar redondo para listas y chats: la foto con un elefante pequeño, el elefante solo
 * o la inicial para quien no tiene perfil de equipo.
 */
export function StaffBubble({ seed, name, visual, sizeClassName, sizes, initialClassName = "bg-yambo-green-500 text-white" }: StaffBubbleProps) {
    const { t } = useTranslation();
    if (!visual) {
        return (
            <div
                aria-hidden="true"
                className={`${sizeClassName} shrink-0 rounded-full flex items-center justify-center text-[10px] font-black shadow-sm ring-2 ring-white ${initialClassName}`}
            >
                {(name || "U").charAt(0).toUpperCase()}
            </div>
        );
    }
    if (!visual.photo) {
        return (
            <div className={`${sizeClassName} shrink-0 rounded-full overflow-hidden ring-2 ring-white shadow-sm bg-yambo-green-50`}>
                <ElephantAvatar seed={seed} config={visual.avatar} title={name} className="w-full h-full" />
            </div>
        );
    }
    return (
        // El recorte va en el círculo interior para que el elefante pueda asomar por la esquina
        <div className={`${sizeClassName} relative shrink-0`}>
            <div className="w-full h-full rounded-full overflow-hidden ring-2 ring-white shadow-sm bg-yambo-green-50">
                <ResponsiveImage src={visual.photo} alt={name} className="w-full h-full object-cover" sizes={sizes} maxWidth={160} />
            </div>
            <div className="absolute -bottom-0.5 -right-0.5 w-1/2 h-1/2 rounded-full overflow-hidden ring-2 ring-white bg-white">
                <ElephantAvatar seed={seed} config={visual.avatar} title={t("staffVisual.elephantOf", { name })} className="w-full h-full" />
            </div>
        </div>
    );
}
