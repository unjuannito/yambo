import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StaffBubble, StaffPortrait } from "./StaffPortrait";

const avatar = { background: 3, clothes: "hoodie", eyes: "happy", hair: "curls", top: "none", extra: "none", trunk: "up", flip: false } as const;

describe("StaffPortrait", () => {
    it("shows the photo with the elephant in a corner", () => {
        render(<StaffPortrait seed="U1" name="Lau" visual={{ photo: "/uploads/lau.jpg", avatar }} sizes="100px" />);

        expect(screen.getByRole("img", { name: "Lau" })).toHaveAttribute("src", "/uploads/lau.jpg");
        expect(screen.getByRole("img", { name: "Elefante de Lau" })).toBeInTheDocument();
    });

    it("uses the elephant as the picture when there is no photo", () => {
        const { container } = render(<StaffPortrait seed="U1" name="Lau" visual={{ photo: null, avatar }} sizes="100px" />);

        expect(screen.getByRole("img", { name: "Lau" }).tagName.toLowerCase()).toBe("svg");
        expect(container.querySelector("img")).toBeNull();
    });

    it("draws the default elephant when none was customised", () => {
        render(<StaffPortrait seed="U1" name="Lau" visual={{ photo: "/uploads/lau.jpg" }} sizes="100px" />);

        expect(screen.getByRole("img", { name: "Elefante de Lau" })).toBeInTheDocument();
    });
});

describe("StaffBubble", () => {
    it("shows the photo with a small elephant", () => {
        render(<StaffBubble seed="U1" name="Lau" visual={{ photo: "/uploads/lau.jpg", avatar }} sizeClassName="w-7 h-7" sizes="28px" />);

        expect(screen.getByRole("img", { name: "Lau" })).toHaveAttribute("src", "/uploads/lau.jpg");
        expect(screen.getByRole("img", { name: "Elefante de Lau" })).toBeInTheDocument();
    });

    it("shows only the elephant without a visible photo", () => {
        const { container } = render(<StaffBubble seed="U1" name="Lau" visual={{ photo: null, avatar }} sizeClassName="w-7 h-7" sizes="28px" />);

        expect(screen.getByRole("img", { name: "Lau" })).toBeInTheDocument();
        expect(container.querySelector("img")).toBeNull();
    });

    it("keeps the initial for accounts without a team profile", () => {
        const { container } = render(<StaffBubble seed="F1" name="familia pérez" visual={null} sizeClassName="w-6 h-6" sizes="24px" />);

        expect(screen.getByText("F")).toBeInTheDocument();
        expect(screen.queryByRole("img")).not.toBeInTheDocument();
        expect(container.querySelector("svg")).toBeNull();
    });
});
