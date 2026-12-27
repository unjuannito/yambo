package es.yambo_alco.web.model;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ProductContentTest {

    private static ProductContent.Section section(String type, String title, boolean enabled, String md) {
        return ProductContent.Section.builder().type(type).title(title).enabled(enabled).markdown(md).build();
    }

    @Test
    void sanitize_Null_ReturnsEmptyContent() {
        ProductContent out = ProductContent.sanitize(null);
        assertTrue(out.getSections().isEmpty());
        assertTrue(out.getFeatures().isEmpty());
        assertEquals(1, out.getVersion());
    }

    @Test
    void sanitize_KeepsValidSectionsAndGeneratesIds() {
        ProductContent raw = ProductContent.builder().sections(List.of(
                section("description", " Descripción ", true, "Texto"),
                section("sizeGuide", "", false, "| a | b |"),
                section("custom", "Cuidados", true, "Lavar a 30º"))).build();

        ProductContent out = ProductContent.sanitize(raw);

        assertEquals(3, out.getSections().size());
        assertEquals("Descripción", out.getSections().get(0).getTitle());
        assertEquals("Guía de tallas", out.getSections().get(1).getTitle()); // título por defecto
        assertFalse(out.getSections().get(1).isEnabled());                   // deshabilitada se conserva
        out.getSections().forEach(s -> assertFalse(s.getId().isBlank()));
        assertEquals(3, out.getSections().stream().map(ProductContent.Section::getId).distinct().count());
    }

    @Test
    void sanitize_DropsUnknownTypesAndDuplicatedUniqueSections() {
        ProductContent raw = ProductContent.builder().sections(List.of(
                section("description", null, true, "uno"),
                section("description", null, true, "dos"),
                section("sizeGuide", null, true, "x"),
                section("sizeGuide", null, true, "y"),
                section("hack", "Malo", true, "z"),
                section("custom", "A", true, ""),
                section("custom", "B", true, ""))).build();

        ProductContent out = ProductContent.sanitize(raw);

        assertEquals(4, out.getSections().size());
        assertEquals("uno", out.descriptionMarkdown());
    }

    @Test
    void sanitize_NormalizesFeatures() {
        ProductContent raw = ProductContent.builder().features(List.of(
                new ProductContent.Feature("users", "  Unisex "),
                new ProductContent.Feature("no-existe", "Tejido resistente"),
                new ProductContent.Feature("star", "   "),
                new ProductContent.Feature(null, "x".repeat(100)))).build();

        ProductContent out = ProductContent.sanitize(raw);

        assertEquals(3, out.getFeatures().size());
        assertEquals("Unisex", out.getFeatures().get(0).getLabel());
        assertEquals("check", out.getFeatures().get(1).getIcon());
        assertEquals(40, out.getFeatures().get(2).getLabel().length());
    }

    @Test
    void sanitize_LimitsAmounts() {
        ProductContent raw = new ProductContent();
        raw.setFeatures(java.util.stream.IntStream.range(0, 20)
                .mapToObj(i -> new ProductContent.Feature("check", "F" + i)).toList());
        raw.setSections(java.util.stream.IntStream.range(0, 20)
                .mapToObj(i -> section("custom", "S" + i, true, "")).toList());

        ProductContent out = ProductContent.sanitize(raw);

        assertEquals(8, out.getFeatures().size());
        assertEquals(8, out.getSections().size());
    }

    @Test
    void product_SetContent_MirrorsDescriptionAndSerializesJson() throws Exception {
        Product product = Product.builder().name("P").build();
        product.setContent(ProductContent.builder().sections(List.of(
                section("description", null, true, "Hola"),
                section("sizeGuide", null, true, "| M | 1 |"))).build());

        assertEquals("Hola", product.getDescription());
        ProductContent parsed = new ObjectMapper().readValue(product.getContentJson(), ProductContent.class);
        assertEquals(2, parsed.getSections().size());
        assertEquals("sizeGuide", parsed.getSections().get(1).getType());
    }

    @Test
    void product_GetContent_ReadsStoredJsonAndToleratesGarbage() {
        Product ok = Product.builder().name("P")
                .contentJson("{\"version\":1,\"features\":[{\"icon\":\"users\",\"label\":\"Unisex\"}],\"sections\":[]}")
                .build();
        assertEquals("Unisex", ok.getContent().getFeatures().get(0).getLabel());

        Product bad = Product.builder().name("P").contentJson("no es json").build();
        assertTrue(bad.getContent().getSections().isEmpty());
    }
}
