package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.model.SubsidyLogo;
import es.yambo_alco.web.repository.SubsidyLogoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class SubsidyLogoService {

    private static final String UPLOADS_PREFIX = "/uploads/";

    private final SubsidyLogoRepository subsidyLogoRepository;
    private final FileStorageService fileStorageService;

    public List<SubsidyLogoRepository.LogoSummary> getAll() {
        return subsidyLogoRepository.findAllByOrderByCreatedAtDescIdAsc();
    }

    /**
     * Adds a logo to the library.
     *
     * @param imageUrl url of an image uploaded through {@code POST /files}
     */
    @Transactional
    public SubsidyLogo create(String alt, String imageUrl) {
        String label = alt.strip();
        if (label.isEmpty() || label.length() > 160) {
            throw new BadRequestException("Indica un texto alternativo de hasta 160 caracteres");
        }
        if (imageUrl == null || !imageUrl.startsWith(UPLOADS_PREFIX) || imageUrl.length() > 500) {
            throw new BadRequestException("Sube primero la imagen del logo");
        }
        SubsidyLogo logo = SubsidyLogo.builder()
                .alt(label)
                .imageUrl(imageUrl)
                .build();
        return subsidyLogoRepository.save(logo);
    }

    /** Copies the logos still stored in the database to the uploads. Does nothing once all are files. */
    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void migrateLegacyImages() {
        int moved = 0;
        for (SubsidyLogo logo : subsidyLogoRepository.findByImageUrlIsNull()) {
            if (logo.getLegacyImage() == null) {
                continue;
            }
            // Legacy images were normalized to PNG on upload
            String storedName = fileStorageService.store(logo.getLegacyImage(), logo.getAlt() + ".png");
            logo.setImageUrl(UPLOADS_PREFIX + storedName);
            logo.setLegacyImage(null);
            subsidyLogoRepository.saveAndFlush(logo);
            moved++;
        }
        if (moved > 0) {
            log.info("Moved {} subsidy logos from the database to the uploads", moved);
        }
    }
}
