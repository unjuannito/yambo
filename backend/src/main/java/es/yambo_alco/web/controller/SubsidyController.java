package es.yambo_alco.web.controller;

import es.yambo_alco.web.service.SubsidyInput;
import es.yambo_alco.web.service.SubsidyService;
import es.yambo_alco.web.service.SubsidyView;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class SubsidyController {
    private final SubsidyService service;

    @GetMapping("/public/subsidies")
    public List<SubsidyView> listPublished(@RequestParam(required = false) Integer year) {
        return service.listPublished(year);
    }

    @GetMapping("/public/subsidies/{id}")
    public SubsidyView getPublished(@PathVariable UUID id) {
        return service.getPublished(id);
    }

    @GetMapping("/admin/subsidies")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'read')")
    public List<SubsidyView> listAdmin() {
        return service.listAdmin();
    }

    @GetMapping("/admin/subsidies/{id}")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'read')")
    public SubsidyView getAdmin(@PathVariable UUID id) {
        return service.getAdmin(id);
    }

    @PostMapping("/admin/subsidies")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'create')")
    @ResponseStatus(HttpStatus.CREATED)
    public SubsidyView create(@Valid @RequestBody SubsidyInput input) {
        return service.create(input);
    }

    @PutMapping("/admin/subsidies/{id}")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'update')")
    public SubsidyView update(@PathVariable UUID id, @Valid @RequestBody SubsidyInput input) {
        return service.update(id, input);
    }
}
