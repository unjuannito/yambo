import {
    type RouteConfig,
    index,
    route,
    layout,
} from "@react-router/dev/routes";

export default [
    layout("routes/public/_layout.tsx", [
        index("routes/public/index.tsx"),
        route("actividades", "routes/public/actividades.tsx"),
        route("actividades/:id", "routes/public/actividad.$id.tsx"),
        route("contacto", "routes/public/contacto.tsx"),
        route("equipo", "routes/public/equipo.tsx"),
        route("proyectos", "routes/public/proyectos.tsx"),
        route("proyectos/:projectId", "routes/public/proyecto.tsx"),
        route("subvenciones", "routes/public/subvenciones.tsx"),
        route("subvenciones/:id", "routes/public/subvencion.tsx"),
        route("legal/:id", "routes/public/legal.$id.tsx"),
        route("anuncios", "routes/public/anuncios.tsx"),
        route("anuncios/:id", "routes/public/anuncio.$id.tsx"),
    ]),
    route("monitores", "routes/public/monitores.tsx"),
    layout("routes/dashboard/_layout.tsx", [
        // Inicio
        route("mi-espacio", "routes/dashboard/index.tsx"),
        route("mi-espacio/cuenta", "routes/dashboard/account/my-account.tsx"),
        route("mi-espacio/cuenta/elefante", "routes/dashboard/account/avatar.tsx"),

        // Administración
        route("mi-espacio/admin/usuarios", "routes/dashboard/users/index.tsx"),
        route("mi-espacio/admin/usuarios/:userId", "routes/dashboard/users/$userId/_layout.tsx", [
            index("routes/dashboard/users/$userId/index.tsx"),
            route("perfil", "routes/dashboard/users/$userId/perfil.tsx"),
            route("permisos", "routes/dashboard/users/$userId/permisos.tsx"),
            route("proyectos", "routes/dashboard/users/$userId/proyectos.tsx"),
            route("historial", "routes/dashboard/users/$userId/historial.tsx"),
        ]),
        route("mi-espacio/admin/perfiles", "routes/dashboard/profiles/index.tsx"),
        route("mi-espacio/admin/roles", "routes/dashboard/roles/index.tsx"),
        route(
            "mi-espacio/admin/invitaciones-nominativas",
            "routes/dashboard/nominative-invitations.tsx",
        ),
        route(
            "mi-espacio/admin/invitaciones",
            "routes/dashboard/invitations.tsx",
        ),
        route("mi-espacio/admin/pedidos", "routes/dashboard/orders/index.tsx"),
        route("mi-espacio/admin/configuracion", "routes/dashboard/settings/index.tsx"),
        route("mi-espacio/admin/pagina-principal", "routes/dashboard/settings/main-page.tsx"),
        route("mi-espacio/admin/apariencia", "routes/dashboard/settings/appearance.tsx"),
        route("mi-espacio/admin/subvenciones", "routes/dashboard/settings/subvenciones.tsx"),
        route("mi-espacio/admin/seo", "routes/dashboard/seo/index.tsx"),
        route("mi-espacio/admin/legal", "routes/dashboard/legal/index.tsx"),
        route("mi-espacio/admin/correo", "routes/dashboard/emails/index.tsx"),
        route("mi-espacio/admin/anuncios", "routes/dashboard/notices/index.tsx"),
        route("mi-espacio/admin/informes", "routes/dashboard/reports/index.tsx"),
        route("mi-espacio/admin/guias", "routes/dashboard/guides/_layout.tsx", [
            index("routes/dashboard/guides/index.tsx"),
            route(":slug", "routes/dashboard/guides/$slug.tsx"),
        ]),

        // Proyectos
        route("mi-espacio/admin/equipo", "routes/dashboard/staff/index.tsx"),
        route("mi-espacio/proyectos", "routes/dashboard/projects/_shell.tsx", [
            index("routes/dashboard/projects/index.tsx"),
            route(":projectId", "routes/dashboard/projects/$projectId/_layout.tsx", [
                index("routes/dashboard/projects/$projectId/index.tsx"),
                route("equipo", "routes/dashboard/projects/$projectId/equipo.tsx"),
                route("padres", "routes/dashboard/projects/$projectId/padres.tsx"),
                route("ajustes", "routes/dashboard/projects/$projectId/ajustes.tsx"),
                // URLs anteriores a la fusión de «Equipos» y «Personal»
                route("equipos", "routes/dashboard/projects/$projectId/index.tsx", { id: "project-legacy-equipos" }),
                route("personal", "routes/dashboard/projects/$projectId/index.tsx", { id: "project-legacy-personal" }),
            ]),
        ]),

        // Actividades
        route("mi-espacio/actividades", "routes/dashboard/activities/index.tsx"),

        // Pedidos de usuario
        route("mi-espacio/mis-pedidos", "routes/dashboard/orders/my-orders.tsx"),

        // Incidencias
        route("mi-espacio/incidencias", "routes/dashboard/issues/index.tsx"),
        route("mi-espacio/incidencias/:issueId", "routes/dashboard/issues/$issueId.tsx"),
        route("mi-espacio/admin/incidencias", "routes/dashboard/issues/admin.tsx"),

        // Merch (con CartContext)
        layout("routes/dashboard/_layout-merch.tsx", [
            route("mi-espacio/articulos", "routes/dashboard/merch/index.tsx"),
            route(
                "mi-espacio/articulos/colecciones",
                "routes/dashboard/merch/drops.tsx",
            ),
            route(
                "mi-espacio/articulos/:productId",
                "routes/dashboard/merch/product.tsx",
            ),
            route(
                "mi-espacio/articulos/nuevo",
                "routes/dashboard/merch/product-new.tsx",
            ),
            route(
                "mi-espacio/articulos/:productId/configurar",
                "routes/dashboard/merch/product-edit.tsx",
            ),
            route("mi-espacio/cesta", "routes/dashboard/merch/cart.tsx"),
        ]),
    ]),
    route("/design-system", "routes/design-system.tsx"),
    route("/login", "routes/login.tsx"),
    route("/register", "routes/register.tsx"),
    route("/project-role-invitation/:token", "routes/project-role-invitation.tsx"),
    route("/forgot-password", "routes/forgot-password.tsx"),
    route("/reset-password", "routes/reset-password.tsx"),

    // SEO resource routes
    route("sitemap.xml", "routes/sitemap[.]xml.tsx"),
    route("robots.txt", "routes/robots[.]txt.tsx"),
    route("indexnow-key.txt", "routes/indexnow-key[.]txt.tsx"),
    // Imágenes para compartir enlaces (og:image)
    route("og/actividades/:id", "routes/og/actividad.$id.tsx"),
    route("og/proyectos/:id", "routes/og/proyecto.$id.tsx"),
    route("og/invitacion", "routes/og/invitacion.tsx"),
    route("og/invitacion/:token", "routes/og/invitacion.$token.tsx"),
    route("og/legal/:id", "routes/og/legal.$id.tsx"),
    route("og/anuncios/:id", "routes/og/anuncio.$id.tsx"),
    route("og/:page", "routes/og/pagina.tsx"),
] satisfies RouteConfig;
