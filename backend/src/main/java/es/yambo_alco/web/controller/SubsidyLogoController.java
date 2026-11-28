package es.yambo_alco.web.controller;

import es.yambo_alco.web.service.SubsidyLogoService;
import es.yambo_alco.web.service.SubsidyLogoService.Logo;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
public class SubsidyLogoController {
    private final SubsidyLogoService service;

    @GetMapping("/admin/subsidy-logos")
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'read')")
    public List<Logo> list() { return service.list(); }

    @PostMapping(value = "/admin/subsidy-logos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@permissionCheck.hasPermission('settings', 'update')")
    @ResponseStatus(HttpStatus.CREATED)
    public Logo upload(@RequestParam MultipartFile file, @RequestParam String alt) {
        return service.upload(file, alt);
    }

    // Library assets are explicitly public; drafts and their placement remain private.
    @GetMapping(value = "/public/subsidy-logos/{id}", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(service.image(id));
    }
}
