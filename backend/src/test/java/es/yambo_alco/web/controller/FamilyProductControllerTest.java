package es.yambo_alco.web.controller;

import es.yambo_alco.web.config.TestSecurityConfig;
import es.yambo_alco.web.model.FamilyProduct;
import es.yambo_alco.web.model.Product;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.enums.FamilyProductStatus;
import es.yambo_alco.web.service.AuthService;
import es.yambo_alco.web.service.BatchEmailService;
import es.yambo_alco.web.service.FamilyProductService;
import es.yambo_alco.web.service.FamilyProductWatcherService;
import es.yambo_alco.web.util.PermissionCheckService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = FamilyProductController.class)
@Import(TestSecurityConfig.class)
@SuppressWarnings("null")
class FamilyProductControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private FamilyProductService familyProductService;

    @MockitoBean
    private PermissionCheckService permissionCheckService;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private BatchEmailService batchEmailService;

    @MockitoBean
    private FamilyProductWatcherService familyProductWatcherService;

    @BeforeEach
    void setUp() {
        when(permissionCheckService.hasPermission(anyString(), anyString())).thenReturn(true);
        when(permissionCheckService.hasPermission(any(es.yambo_alco.web.model.enums.PermissionResource.class),
                any(es.yambo_alco.web.model.enums.PermissionAction.class))).thenReturn(true);
    }

    @Test
    @WithMockUser
    void createFamilyProduct_WithStartAndEnd_ShouldReturnCreated() throws Exception {
        LocalDateTime start = LocalDateTime.now().minusDays(1);
        LocalDateTime end = LocalDateTime.now().plusDays(10);

        FamilyProduct familyProduct = FamilyProduct.builder()
                .id("FAM001")
                .name("Drop")
                .startTms(start)
                .endTms(end)
                .projects(Set.of(Project.builder().id("PRJ001").build()))
                .build();

        when(familyProductService.createFamilyProduct(anyString(), any(LocalDateTime.class), any(LocalDateTime.class), any(), any()))
                .thenReturn(familyProduct);

        String payload = """
                {
                    "name": "Drop",
                    "startTms": "2026-01-01T10:00:00",
                    "endTms": "2026-02-01T10:00:00",
                    "projectIds": ["PRJ001"]
                }
                """;

        mockMvc.perform(post("/family-products")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("FAM001"))
                .andExpect(jsonPath("$.startTms").exists())
                .andExpect(jsonPath("$.endTms").exists())
                .andExpect(jsonPath("$.projectIds[0]").value("PRJ001"));
    }

    @Test
    @WithMockUser
    void updateFamilyProduct_WithStartAndEnd_ShouldReturnOk() throws Exception {
        LocalDateTime start = LocalDateTime.now().minusDays(2);
        LocalDateTime end = LocalDateTime.now().plusDays(2);

        FamilyProduct familyProduct = FamilyProduct.builder()
                .id("FAM001")
                .name("Drop Updated")
                .startTms(start)
                .endTms(end)
                .build();

        when(familyProductService.updateFamilyProduct(anyString(), any(), any(), any(), any(), any()))
                .thenReturn(familyProduct);

        String payload = """
                {
                    "name": "Drop Updated",
                    "startTms": "2026-01-02T10:00:00",
                    "endTms": "2026-02-02T10:00:00"
                }
                """;

        mockMvc.perform(put("/family-products/FAM001")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Drop Updated"))
                .andExpect(jsonPath("$.startTms").exists())
                .andExpect(jsonPath("$.endTms").exists());
    }

    @Test
    @WithMockUser
    void cloneFamilyProduct_ShouldReturnCreatedDraft() throws Exception {
        FamilyProduct copy = FamilyProduct.builder()
                .id("FAM002").name("Verano 2026")
                .startTms(LocalDateTime.now().plusDays(1)).endTms(LocalDateTime.now().plusDays(30))
                .status(FamilyProductStatus.DRAFT)
                .build();

        when(familyProductService.cloneFamilyProduct(anyString(), anyString(), any(LocalDateTime.class),
                any(LocalDateTime.class), any(), any(), any(), org.mockito.ArgumentMatchers.anyBoolean()))
                .thenReturn(copy);

        String payload = """
                {
                    "name": "Verano 2026",
                    "startTms": "2030-01-01T10:00:00",
                    "endTms": "2030-02-01T10:00:00",
                    "productIds": ["P1", "P2"],
                    "copyWatchers": true
                }
                """;

        mockMvc.perform(post("/family-products/FAM001/clone")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("FAM002"))
                .andExpect(jsonPath("$.status").value("DRAFT"));

        verify(familyProductService).cloneFamilyProduct(eq("FAM001"), eq("Verano 2026"), any(LocalDateTime.class),
                any(LocalDateTime.class), isNull(), isNull(), eq(java.util.Set.of("P1", "P2")), eq(true));
    }

    @Test
    @WithMockUser
    void cloneFamilyProduct_WithoutDates_ShouldReturnBadRequest() throws Exception {
        mockMvc.perform(post("/family-products/FAM001/clone")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\": \"Copia\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser
    void listCollectionProducts_ShouldReturnSummaries() throws Exception {
        Product p = Product.builder().id("P1").name("Camiseta").active(true)
                .basePrice(BigDecimal.valueOf(12.5)).build();
        p.setImages(List.of("/uploads/a.png", "/uploads/b.png"));
        when(familyProductService.listProductsOfFamily("FAM001")).thenReturn(List.of(p));

        mockMvc.perform(get("/family-products/FAM001/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("P1"))
                .andExpect(jsonPath("$[0].name").value("Camiseta"))
                .andExpect(jsonPath("$[0].imageCount").value(2));
    }
}
