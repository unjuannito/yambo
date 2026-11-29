import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDown, faArrowUp, faXmark } from "@fortawesome/free-solid-svg-icons";
import type { SubsidyLogo } from "~/services/subsidyService";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";

interface LogoPickerProps {
    /** Biblioteca completa de logos reutilizables. */
    logos: SubsidyLogo[];
    /** IDs de logos seleccionados para esta ubicación, en orden de aparición. */
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    /** Máximo de logos por ubicación (límite del backend: 12). */
    max?: number;
    disabled?: boolean;
}

const actionButtonClasses =
    "p-1.5 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-yambo-green-600 hover:border-yambo-green-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors";

/**
 * Selector de logos reutilizables para una ubicación de subvención:
 * elige qué logos de la biblioteca aparecen y en qué orden.
 */
export function LogoPicker({ logos, selectedIds, onChange, max = 12, disabled = false }: LogoPickerProps) {
    const available = logos.filter(logo => !selectedIds.includes(logo.id));
    const selected = selectedIds
        .map(id => logos.find(logo => logo.id === id))
        .filter((logo): logo is SubsidyLogo => logo !== undefined);
    const atMax = selectedIds.length >= max;

    const move = (index: number, delta: number) => {
        const target = index + delta;
        if (target < 0 || target >= selectedIds.length) return;
        const next = [...selectedIds];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    };

    return (
        <div className="space-y-3">
            {selected.length > 0 && (
                <div>
                    <p className="text-xs font-semibold text-gray-500 mb-1.5">
                        Logos en esta ubicación (orden de aparición)
                    </p>
                    <ul className="space-y-1.5">
                        {selected.map((logo, index) => (
                            <li
                                key={logo.id}
                                className="flex items-center gap-2 bg-gray-50 border border-gray-100 rounded-xl px-2.5 py-1.5"
                            >
                                <ResponsiveImage
                                    src={logo.imageUrl ?? ""}
                                    alt={logo.alt}
                                    sizes="32px"
                                    maxWidth={160}
                                    className="w-8 h-8 object-contain bg-white rounded-md border border-gray-100"
                                />
                                <span className="flex-1 text-sm text-gray-700 truncate">{logo.alt}</span>
                                <button
                                    type="button"
                                    aria-label={`Subir ${logo.alt}`}
                                    disabled={disabled || index === 0}
                                    onClick={() => move(index, -1)}
                                    className={actionButtonClasses}
                                >
                                    <FontAwesomeIcon icon={faArrowUp} className="w-3 h-3" />
                                </button>
                                <button
                                    type="button"
                                    aria-label={`Bajar ${logo.alt}`}
                                    disabled={disabled || index === selectedIds.length - 1}
                                    onClick={() => move(index, 1)}
                                    className={actionButtonClasses}
                                >
                                    <FontAwesomeIcon icon={faArrowDown} className="w-3 h-3" />
                                </button>
                                <button
                                    type="button"
                                    aria-label={`Quitar ${logo.alt}`}
                                    disabled={disabled}
                                    onClick={() => onChange(selectedIds.filter(id => id !== logo.id))}
                                    className={`${actionButtonClasses} hover:text-red-600 hover:border-red-300`}
                                >
                                    <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <div>
                <p className="text-xs font-semibold text-gray-500 mb-1.5">
                    Logos disponibles{available.length > 0 ? ` (${available.length})` : ""}
                </p>
                {available.length === 0 ? (
                    <p className="text-xs text-gray-400">
                        No quedan logos por añadir. Sube nuevos logos en la biblioteca de logos.
                    </p>
                ) : (
                    <div className="flex flex-wrap gap-1.5">
                        {available.map(logo => (
                            <button
                                key={logo.id}
                                type="button"
                                aria-label={`Añadir ${logo.alt}`}
                                disabled={disabled || atMax}
                                onClick={() => onChange([...selectedIds, logo.id])}
                                className="flex items-center gap-1.5 border border-gray-200 rounded-full pl-1 pr-2.5 py-1 text-xs text-gray-700 hover:border-yambo-green-400 hover:bg-yambo-green-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                <ResponsiveImage
                                    src={logo.imageUrl ?? ""}
                                    alt=""
                                    sizes="20px"
                                    maxWidth={160}
                                    className="w-5 h-5 object-contain"
                                />
                                {logo.alt}
                            </button>
                        ))}
                    </div>
                )}
                {atMax && (
                    <p className="text-xs text-amber-600 mt-1.5">Máximo de {max} logos por ubicación.</p>
                )}
            </div>
        </div>
    );
}
