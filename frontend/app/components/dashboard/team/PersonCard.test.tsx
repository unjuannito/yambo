import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { PersonCard } from "./PersonCard";
import type { User } from "~/types/userType";

const user = {
    id: "U1",
    name: "Laura García",
    email: "lau@yambo.es",
    staff: { nickname: "Lau", photo: "/uploads/lau.jpg", avatar: null, photoConsent: false, manual: true },
} as unknown as User;

const renderCard = (u: User) =>
    render(
        <MemoryRouter>
            <PersonCard user={u} actions={[]} />
        </MemoryRouter>,
    );

describe("PersonCard", () => {
    it("shows the internal photo with the elephant to whoever can see the team", () => {
        renderCard(user);

        expect(screen.getByRole("img", { name: "Lau" })).toHaveAttribute("src", "/uploads/lau.jpg");
        expect(screen.getByRole("img", { name: "Elefante de Lau" })).toBeInTheDocument();
        expect(screen.getByText("Lau")).toBeInTheDocument();
    });

    it("shows the default elephant when there is no photo", () => {
        const { container } = renderCard({ ...user, staff: { ...user.staff!, photo: null } } as User);

        expect(screen.getByRole("img", { name: "Lau" }).tagName.toLowerCase()).toBe("svg");
        expect(container.querySelector("img")).toBeNull();
    });
});
