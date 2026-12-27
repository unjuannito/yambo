package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
import es.yambo_alco.web.model.FamilyProduct;
import es.yambo_alco.web.model.FamilyProductRoleAccess;
import es.yambo_alco.web.model.FamilyProductWatcher;
import es.yambo_alco.web.model.Product;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.User;
import es.yambo_alco.web.model.enums.FamilyProductStatus;
import es.yambo_alco.web.service.OrderService.PendingOrderEmail;
import es.yambo_alco.web.repository.FamilyProductRepository;
import es.yambo_alco.web.repository.FamilyProductWatcherRepository;
import es.yambo_alco.web.repository.ProductRepository;
import es.yambo_alco.web.repository.ProjectRepository;
import es.yambo_alco.web.repository.spec.FamilyProductSpecifications;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FamilyProductService {

    private final FamilyProductRepository familyProductRepository;
    private final ProjectRepository projectRepository;
    private final OrderService orderService;
    private final BatchEmailService batchEmailService;
    private final ProductRepository productRepository;
    private final FamilyProductWatcherRepository familyProductWatcherRepository;
    private final UploadedFileService uploadedFileService;

    public record FamilyProductUpdateResult(FamilyProduct familyProduct, List<PendingOrderEmail> pendingEmails) {}

    @Transactional
    public FamilyProduct createFamilyProduct(@NonNull String name, @NonNull LocalDateTime startTms,
            @NonNull LocalDateTime endTms,
            Set<String> projectIds,
            Set<FamilyProductRoleAccess> roleAccess) {
        if (familyProductRepository.existsByName(name)) {
            throw new BadRequestException("Family product name already exists");
        }

        if (startTms.isAfter(endTms)) {
            throw new BadRequestException("Start date must be before end date");
        }

        Set<Project> projects = resolveProjects(projectIds);

        FamilyProduct familyProduct = FamilyProduct.builder()
                .name(name)
                .startTms(startTms)
                .endTms(endTms)
                .projects(projects)
                .roleAccess(roleAccess != null ? roleAccess : new HashSet<>())
                .build();

        return familyProductRepository.save(familyProduct);
    }

    /**
     * Clona una colección como BORRADOR (issue #144). Todo en una transacción: si algo falla no
     * queda ni la colección ni los artículos ni las imágenes duplicadas.
     *
     * @param projectIds proyectos de la copia; {@code null} = los de la original
     * @param roleAccess acceso por roles de la copia; {@code null} = el de la original
     * @param productIds artículos de la original que se copian (cada uno debe pertenecer a ella)
     * @param copyWatchers si se copian también los watchers
     */
    @Transactional
    public FamilyProduct cloneFamilyProduct(@NonNull String sourceId, @NonNull String name,
            @NonNull LocalDateTime startTms, @NonNull LocalDateTime endTms,
            Set<String> projectIds, Set<FamilyProductRoleAccess> roleAccess,
            Set<String> productIds, boolean copyWatchers) {
        FamilyProduct source = getFamilyProductById(sourceId);

        String newName = name.trim();
        if (newName.isEmpty()) {
            throw new BadRequestException("Name is required");
        }
        if (familyProductRepository.existsByName(newName)) {
            throw new BadRequestException("Family product name already exists");
        }
        if (startTms.isAfter(endTms)) {
            throw new BadRequestException("Start date must be before end date");
        }
        if (!endTms.isAfter(LocalDateTime.now())) {
            throw new BadRequestException("End date must be in the future");
        }

        List<Product> sourceProducts = productRepository.findByFamilyProductIdOrderByNameAsc(sourceId);
        Set<String> wanted = productIds != null ? productIds : Set.of();
        Set<String> sourceProductIds = new HashSet<>();
        sourceProducts.forEach(p -> sourceProductIds.add(p.getId()));
        if (!sourceProductIds.containsAll(wanted)) {
            throw new BadRequestException("Some products do not belong to the collection being cloned");
        }

        Set<Project> projects = projectIds != null ? resolveProjects(projectIds)
                : (source.getProjects() != null ? new HashSet<>(source.getProjects()) : new HashSet<>());
        Set<FamilyProductRoleAccess> access = roleAccess != null ? roleAccess
                : (source.getRoleAccess() != null ? new HashSet<>(source.getRoleAccess()) : new HashSet<>());

        FamilyProduct copy = familyProductRepository.save(FamilyProduct.builder()
                .name(newName)
                .startTms(startTms)
                .endTms(endTms)
                .status(FamilyProductStatus.DRAFT)
                .projects(projects)
                .roleAccess(new HashSet<>(access))
                .build());

        for (Product original : sourceProducts) {
            if (!wanted.contains(original.getId())) {
                continue;
            }
            List<String> images = new ArrayList<>();
            for (String url : original.getImages() != null ? original.getImages() : List.<String>of()) {
                images.add(uploadedFileService.duplicateByUrl(url));
            }
            Product clone = Product.builder()
                    .name(original.getName())
                    .projectId(original.getProjectId())
                    .active(original.isActive())
                    .basePrice(original.getBasePrice())
                    .optionsJson(original.getOptionsJson())
                    .description(original.getDescription())
                    .contentJson(original.getContentJson())
                    .shortDescription(original.getShortDescription())
                    .familyProduct(copy)
                    .build();
            clone.setImages(images);
            productRepository.save(clone);
        }

        if (copyWatchers) {
            for (FamilyProductWatcher watcher : familyProductWatcherRepository.findByFamilyProductId(sourceId)) {
                familyProductWatcherRepository.save(FamilyProductWatcher.builder()
                        .familyProductId(copy.getId())
                        .email(watcher.getEmail())
                        .userId(watcher.getUserId())
                        .build());
            }
        }

        return copy;
    }

    public List<Product> listProductsOfFamily(@NonNull String familyProductId) {
        getFamilyProductById(familyProductId);
        return productRepository.findByFamilyProductIdOrderByNameAsc(familyProductId);
    }

    public FamilyProduct getFamilyProductById(@NonNull String id) {
        return familyProductRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Family product not found"));
    }

    public Page<FamilyProduct> listFamilyProducts(String name, Boolean active, @NonNull Pageable pageable) {
        Specification<FamilyProduct> spec = Specification.where(null);

        if (name != null) {
            spec = spec.and(FamilyProductSpecifications.nameContains(name));
        }
        if (active != null) {
            if (active) {
                spec = spec.and(FamilyProductSpecifications.active());
            } else {
                spec = spec.and(FamilyProductSpecifications.expired());
            }
        }

        return familyProductRepository.findAll(spec, pageable);
    }

    /**
     * Lista los drops accesibles para un usuario segun sus proyectos y roles.
     * Reemplaza el filtro por userProfileIds para usuarios no-admin.
     */
    public Page<FamilyProduct> listAccessibleFamilyProducts(String name, Boolean active,
            User user, @NonNull Pageable pageable) {
        Specification<FamilyProduct> spec = Specification.where(null);

        if (name != null) {
            spec = spec.and(FamilyProductSpecifications.nameContains(name));
        }
        if (active != null) {
            if (active) {
                spec = spec.and(FamilyProductSpecifications.active());
            } else {
                spec = spec.and(FamilyProductSpecifications.expired());
            }
        }

        // Filtrar por proyectos y roles del usuario
        Set<String> userProjectIds = FamilyProductRoleAccess.projectIds(user);
        Set<String> userRoles = FamilyProductRoleAccess.roles(user);

        if (!userProjectIds.isEmpty() && !userRoles.isEmpty()) {
            spec = spec.and(FamilyProductSpecifications.hasRoleAccess(userProjectIds, userRoles));
        }

        return familyProductRepository.findAll(spec, pageable);
    }

    /**
     * Verifica si un usuario puede acceder a un drop especifico.
     */
    public boolean canAccess(User user, FamilyProduct familyProduct) {
        return FamilyProductRoleAccess.userHasAccess(user, familyProduct.getRoleAccess());
    }

    @Transactional
    public FamilyProduct updateFamilyProduct(@NonNull String id, String name, LocalDateTime startTms,
            LocalDateTime endTms, Set<String> projectIds, Set<FamilyProductRoleAccess> roleAccess) {
        FamilyProduct familyProduct = getFamilyProductById(id);

        if (name != null && !name.trim().isEmpty()) {
            if (!name.equals(familyProduct.getName()) && familyProductRepository.existsByName(name)) {
                throw new BadRequestException("Family product name already exists");
            }
            familyProduct.setName(name.trim());
        }

        if (startTms != null) {
            familyProduct.setStartTms(startTms);
        }

        if (endTms != null) {
            familyProduct.setEndTms(endTms);
        }

        if (familyProduct.getStartTms() != null && familyProduct.getEndTms() != null
                && familyProduct.getStartTms().isAfter(familyProduct.getEndTms())) {
            throw new BadRequestException("Start date must be before end date");
        }

        if (projectIds != null) {
            familyProduct.setProjects(resolveProjects(projectIds));
        }

        if (roleAccess != null) {
            familyProduct.setRoleAccess(roleAccess);
        }

        return familyProductRepository.save(familyProduct);
    }

    @Transactional
    public void deleteFamilyProduct(@NonNull String id) {
        FamilyProduct familyProduct = getFamilyProductById(id);
        // TODO: Check if family has associated products and handle accordingly
        familyProductRepository.delete(familyProduct);
    }

    @Transactional
    public FamilyProduct assignProjectsToFamily(@NonNull String familyId, @NonNull Set<String> projectIds) {
        FamilyProduct familyProduct = getFamilyProductById(familyId);
        familyProduct.setProjects(resolveProjects(projectIds));
        return familyProductRepository.save(familyProduct);
    }

    @Transactional
    public FamilyProduct assignRoleAccess(@NonNull String familyId, @NonNull Set<FamilyProductRoleAccess> roleAccess) {
        FamilyProduct familyProduct = getFamilyProductById(familyId);
        familyProduct.setRoleAccess(roleAccess);
        return familyProductRepository.save(familyProduct);
    }

    private Set<Project> resolveProjects(Set<String> projectIds) {
        Set<Project> projects = new HashSet<>();
        if (projectIds != null && !projectIds.isEmpty()) {
            for (String projectId : projectIds) {
                Project project = projectRepository.findById(projectId)
                        .orElseThrow(() -> new ResourceNotFoundException("Project not found: " + projectId));
                projects.add(project);
            }
        }
        return projects;
    }

    public List<FamilyProduct> getActiveFamilyProducts() {
        Specification<FamilyProduct> spec = FamilyProductSpecifications.active();
        return familyProductRepository.findAll(spec);
    }

    public List<FamilyProduct> getExpiredFamilyProducts() {
        Specification<FamilyProduct> spec = FamilyProductSpecifications.expired();
        return familyProductRepository.findAll(spec);
    }

    /**
     * Update family product status and propagate to all order products.
     * Validates allowed status transitions.
     */
    @Transactional
    public FamilyProductUpdateResult updateFamilyProductStatus(@NonNull String id, @NonNull FamilyProductStatus status) {
        FamilyProduct familyProduct = getFamilyProductById(id);

        FamilyProductStatus currentStatus = familyProduct.getStatus();
        if (currentStatus == status) {
            return new FamilyProductUpdateResult(familyProduct, List.of());
        }

        validateStatusTransition(currentStatus, status);

        familyProduct.setStatus(status);
        FamilyProduct saved = familyProductRepository.save(familyProduct);

        // Propagate status change to orders
        List<PendingOrderEmail> pendingEmails = orderService.updateOrderStatusByFamilyProduct(id, status);

        return new FamilyProductUpdateResult(saved, pendingEmails);
    }

    /**
     * Close expired OPEN drops.
     * Called by the scheduler when endTms has passed and the status is still OPEN.
     */
    @Transactional
    public void closeExpiredDrops() {
        List<FamilyProduct> expiredDrops = familyProductRepository
                .findByStatusAndEndTmsBefore(FamilyProductStatus.OPEN, LocalDateTime.now());

        List<PendingOrderEmail> allPendingEmails = new ArrayList<>();

        for (FamilyProduct drop : expiredDrops) {
            drop.setStatus(FamilyProductStatus.ORDER_CLOSED);
            familyProductRepository.save(drop);

            List<PendingOrderEmail> pendingEmails = orderService.updateOrderStatusByFamilyProduct(drop.getId(), FamilyProductStatus.ORDER_CLOSED);
            allPendingEmails.addAll(pendingEmails);
        }

        if (!allPendingEmails.isEmpty()) {
            String batchId = UUID.randomUUID().toString();
            batchEmailService.processBatchOrderEmails(batchId, null, allPendingEmails);
        }
    }

    private void validateStatusTransition(FamilyProductStatus from, FamilyProductStatus to) {
        boolean valid = switch (from) {
            case OPEN -> to == FamilyProductStatus.ORDER_CLOSED || to == FamilyProductStatus.CANCELED;
            case ORDER_CLOSED -> to == FamilyProductStatus.PENDING_FABRICATION || to == FamilyProductStatus.CANCELED;
            case PENDING_FABRICATION -> to == FamilyProductStatus.TO_BE_DELIVERED || to == FamilyProductStatus.CANCELED;
            case TO_BE_DELIVERED -> to == FamilyProductStatus.DELIVERED || to == FamilyProductStatus.CANCELED;
            case DRAFT -> to == FamilyProductStatus.OPEN;
            case DELIVERED, CANCELED -> false;
        };

        if (!valid) {
            throw new BadRequestException(
                    String.format("Cannot transition from %s to %s", from, to));
        }
    }
}
