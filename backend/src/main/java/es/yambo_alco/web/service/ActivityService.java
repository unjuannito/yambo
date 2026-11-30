package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
import es.yambo_alco.web.model.Activity;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.User;
import es.yambo_alco.web.model.enums.ActivityStatus;
import es.yambo_alco.web.repository.ActivityRepository;
import es.yambo_alco.web.repository.ProjectRepository;
import es.yambo_alco.web.repository.UserRepository;
import es.yambo_alco.web.repository.spec.ActivitySpecifications;
import es.yambo_alco.web.util.PublicPaths;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ActivityService {

    private final ActivityRepository activityRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final ActivityWaitlistService activityWaitlistService;
    private final SlugService slugService;
    private final IndexNowService indexNowService;

    public Activity getActivityById(@NonNull String id) {
        return activityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Activity not found"));
    }

    public List<Activity> getPublicActivities() {
        return activityRepository.findByIsPublicTrueOrderByDateDesc();
    }

    public Page<Activity> listActivities(String name, ActivityStatus status, Boolean isPublic,
                                           String projectId, String managerId,
                                           LocalDateTime startDate, LocalDateTime endDate,
                                           @NonNull Pageable pageable) {
        Specification<Activity> spec = Specification.where(null);
        spec = spec.and(ActivitySpecifications.nameContains(name));
        spec = spec.and(ActivitySpecifications.statusEquals(status));
        spec = spec.and(ActivitySpecifications.isPublicEquals(isPublic));
        spec = spec.and(ActivitySpecifications.projectIdEquals(projectId));
        spec = spec.and(ActivitySpecifications.managerIdEquals(managerId));
        if (startDate != null || endDate != null) {
            spec = spec.and(ActivitySpecifications.dateBetween(startDate, endDate));
        }
        return activityRepository.findAll(spec, pageable);
    }

    public Activity createActivity(@NonNull String name, String description, String image, String location, BigDecimal price, LocalDateTime date,
                                   LocalDateTime endDate, ActivityStatus status, Boolean isPublic,
                                   @NonNull String projectId, String managerId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found"));

        User manager = null;
        if (managerId != null && !managerId.isBlank()) {
            String normalizedManagerId = managerId.trim();
            manager = userRepository.findById(normalizedManagerId)
                    .orElseThrow(() -> new ResourceNotFoundException("Manager user not found"));
            validateManagerBelongsToProject(manager, projectId);
        }

        Activity activity = Activity.builder()
                .name(name)
                .description(description)
                .image(image)
                .location(location)
                .price(price)
                .date(date)
                .endDate(endDate)
                .status(status != null ? status : ActivityStatus.PLANNED)
                .isPublic(isPublic != null ? isPublic : false)
                .project(project)
                .manager(manager)
                .slug(slugService.forActivity(name, date))
                .build();

        Activity saved = activityRepository.save(activity);
        indexNowService.notifyChanged(PublicPaths.ACTIVITIES, null, PublicPaths.activity(activity));
        return saved;
    }

    public Activity updateActivity(@NonNull String id, String name, String description, String image, String location, BigDecimal price, LocalDateTime date,
                                   LocalDateTime endDate, ActivityStatus status, Boolean isPublic,
                                   String projectId, String managerId) {
        Activity activity = getActivityById(id);
        String oldPath = PublicPaths.activity(activity);

        if (name != null && !name.trim().isEmpty()) {
            activity.setName(name.trim());
        }
        if (description != null) {
            activity.setDescription(description);
        }
        if (image != null) {
            activity.setImage(image);
        }
        if (location != null) {
            activity.setLocation(location);
        }
        if (price != null) {
            activity.setPrice(price);
        }
        if (date != null) {
            activity.setDate(date);
        }
        if (endDate != null) {
            activity.setEndDate(endDate);
        }
        if (status != null) {
            ActivityStatus oldStatus = activity.getStatus();
            activity.setStatus(status);

            // Notify waitlist when activity changes from PLANNED to OPEN_REGISTRATION
            if (oldStatus == ActivityStatus.PLANNED && status == ActivityStatus.OPEN_REGISTRATION) {
                activityWaitlistService.notifyAll(id);
            }
        }
        if (isPublic != null) {
            activity.setPublic(isPublic);
        }
        if (projectId != null) {
            Project project = projectRepository.findById(projectId)
                    .orElseThrow(() -> new ResourceNotFoundException("Project not found"));
            activity.setProject(project);
        }
        if (managerId != null) {
            if (managerId.isEmpty()) {
                activity.setManager(null);
            } else {
                User manager = userRepository.findById(managerId)
                        .orElseThrow(() -> new ResourceNotFoundException("Manager user not found"));
                String effectiveProjectId = projectId != null ? projectId : activity.getProject().getId();
                validateManagerBelongsToProject(manager, effectiveProjectId);
                activity.setManager(manager);
            }
        }

        Activity saved = activityRepository.save(activity);
        indexNowService.notifyChanged(PublicPaths.ACTIVITIES, oldPath, PublicPaths.activity(activity));
        return saved;
    }

    public List<User> getStaffByProject(@NonNull String projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new ResourceNotFoundException("Project not found");
        }
        return userRepository.findStaffByProjectId(projectId);
    }

    public List<User> getAllStaff() {
        return userRepository.findStaff();
    }

    public void deleteActivity(@NonNull String id) {
        Activity activity = getActivityById(id);
        String oldPath = PublicPaths.activity(activity);
        activityRepository.delete(activity);
        indexNowService.notifyChanged(PublicPaths.ACTIVITIES, oldPath, null);
    }

    private void validateManagerBelongsToProject(User manager, String projectId) {
        List<User> projectStaff = userRepository.findStaffByProjectId(projectId);
        boolean belongs = projectStaff.stream().anyMatch(m -> m.getId().equals(manager.getId()));
        if (!belongs) {
            throw new BadRequestException("El responsable seleccionado no pertenece al equipo del proyecto");
        }
    }
}
