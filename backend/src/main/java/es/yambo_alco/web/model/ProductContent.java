package es.yambo_alco.web.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Contenido de la ficha de un artículo, guardado como JSON en {@code product.content}:
 * características destacadas (iconos) y secciones con su texto (descripción, guía de tallas
 * y secciones libres). Cada sección se puede habilitar, deshabilitar y renombrar, y un
 * artículo puede llevar solo las que necesite (p. ej. sin guía de tallas).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class ProductContent {

    public static final int CURRENT_VERSION = 1;
    public static final String EMPTY_JSON = "{\"version\":1,\"features\":[],\"sections\":[]}";

    public static final String TYPE_DESCRIPTION = "description";
    public static final String TYPE_SIZE_GUIDE = "sizeGuide";
    public static final String TYPE_CUSTOM = "custom";
    public static final Set<String> SECTION_TYPES = Set.of(TYPE_DESCRIPTION, TYPE_SIZE_GUIDE, TYPE_CUSTOM);

    /** Iconos que el frontend sabe dibujar; cualquier otro se sustituye por "check". */
    public static final Set<String> FEATURE_ICONS = Set.of(
            "check", "users", "shirt", "layers", "stretch", "shield", "leaf", "droplet", "star",
            "heart", "sun", "snowflake", "ruler", "tag", "palette", "scissors");

    static final int MAX_FEATURES = 8;
    static final int MAX_SECTIONS = 8;
    static final int MAX_LABEL = 40;
    static final int MAX_TITLE = 60;
    static final int MAX_MARKDOWN = 20_000;

    @Builder.Default
    private int version = CURRENT_VERSION;

    @Builder.Default
    private List<Feature> features = new ArrayList<>();

    @Builder.Default
    private List<Section> sections = new ArrayList<>();

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Feature {
        private String icon;
        private String label;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Section {
        private String id;
        /** description | sizeGuide | custom */
        private String type;
        private String title;
        /** Una sección deshabilitada se conserva pero no se muestra en la ficha. */
        @Builder.Default
        private boolean enabled = true;
        private String markdown;
    }

    /** Texto de la sección de descripción (aunque esté deshabilitada), o null si no existe. */
    @JsonIgnore
    public String descriptionMarkdown() {
        return sections == null ? null : sections.stream()
                .filter(s -> TYPE_DESCRIPTION.equals(s.getType()))
                .map(Section::getMarkdown)
                .findFirst()
                .orElse(null);
    }

    /**
     * Normaliza lo recibido: descarta lo inválido, recorta longitudes, deja una sola sección
     * de descripción y una sola de guía de tallas, y genera ids que falten.
     */
    public static ProductContent sanitize(ProductContent raw) {
        ProductContent out = new ProductContent();
        if (raw == null) {
            return out;
        }

        List<Feature> features = new ArrayList<>();
        if (raw.getFeatures() != null) {
            for (Feature f : raw.getFeatures()) {
                if (f == null || f.getLabel() == null || f.getLabel().isBlank()) continue;
                if (features.size() >= MAX_FEATURES) break;
                String icon = f.getIcon() != null && FEATURE_ICONS.contains(f.getIcon()) ? f.getIcon() : "check";
                features.add(new Feature(icon, truncate(f.getLabel().trim(), MAX_LABEL)));
            }
        }
        out.setFeatures(features);

        List<Section> sections = new ArrayList<>();
        Set<String> seenTypes = new LinkedHashSet<>();
        Set<String> seenIds = new LinkedHashSet<>();
        if (raw.getSections() != null) {
            for (Section s : raw.getSections()) {
                if (s == null || s.getType() == null || !SECTION_TYPES.contains(s.getType())) continue;
                if (sections.size() >= MAX_SECTIONS) break;
                boolean unique = !TYPE_CUSTOM.equals(s.getType());
                if (unique && !seenTypes.add(s.getType())) continue;

                String id = s.getId() != null && !s.getId().isBlank() ? s.getId().trim() : null;
                if (id == null || !seenIds.add(id)) {
                    do {
                        id = s.getType().toLowerCase() + "-" + UUID.randomUUID().toString().substring(0, 6);
                    } while (!seenIds.add(id));
                }
                String title = s.getTitle() != null && !s.getTitle().isBlank()
                        ? truncate(s.getTitle().trim(), MAX_TITLE) : defaultTitle(s.getType());
                String markdown = s.getMarkdown() == null ? "" : truncate(s.getMarkdown(), MAX_MARKDOWN);
                sections.add(Section.builder()
                        .id(id).type(s.getType()).title(title).enabled(s.isEnabled()).markdown(markdown)
                        .build());
            }
        }
        out.setSections(sections);
        return out;
    }

    private static String defaultTitle(String type) {
        return switch (type) {
            case TYPE_DESCRIPTION -> "Descripción";
            case TYPE_SIZE_GUIDE -> "Guía de tallas";
            default -> "Sección";
        };
    }

    private static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }
}
