package es.yambo_alco.web.service;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record SubsidyPlacement(boolean visible, @NotNull @Size(max = 12) List<@NotNull UUID> logoIds) {}
