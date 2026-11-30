import type React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MemoryRouter } from 'react-router';
import { IssueChatMessage } from './IssueChatMessage';

describe('IssueChatMessage', () => {
    const baseMessage = {
        id: 'msg-1',
        text: 'This is a test message',
        createdAt: '2024-01-15T10:30:00Z',
        userId: 'USR001',
        userName: 'Test User',
    };

    it('renders user name as a link when message has userId', () => {
        render(
            <MemoryRouter>
                <IssueChatMessage
                    message={baseMessage}
                    isRight={false}
                    isFromCreator={false}
                />
            </MemoryRouter>
        );

        const link = screen.getByRole('link', { name: 'Test User' });
        expect(link).toBeInTheDocument();
        expect(link).toHaveAttribute('href', '/mi-espacio/admin/usuarios/USR001/perfil');
    });

    it('renders user name as plain text when message has no userId', () => {
        const messageWithoutUserId = { ...baseMessage, userId: '' };

        render(
            <MemoryRouter>
                <IssueChatMessage
                    message={messageWithoutUserId}
                    isRight={false}
                    isFromCreator={false}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('Test User')).toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('shows the avatar initial', () => {
        render(
            <MemoryRouter>
                <IssueChatMessage
                    message={baseMessage}
                    isRight={false}
                    isFromCreator={true}
                />
            </MemoryRouter>
        );

        expect(screen.getByText('T')).toBeInTheDocument();
    });
});

describe('IssueChatMessage author visual', () => {
    const message = {
        id: 'msg-2',
        text: 'Ya está resuelto',
        createdAt: '2024-01-15T10:30:00Z',
        userId: 'STF001',
        userName: 'Lau',
    };
    const renderMessage = (props: Partial<React.ComponentProps<typeof IssueChatMessage>> = {}) =>
        render(
            <MemoryRouter>
                <IssueChatMessage message={message} isRight={false} isFromCreator={false} {...props} />
            </MemoryRouter>
        );

    it('shows the photo the viewer may see with the elephant', () => {
        renderMessage({ message: { ...message, userVisual: { photo: '/uploads/lau.jpg', avatar: null } } });

        expect(screen.getByRole('img', { name: 'Lau' })).toHaveAttribute('src', '/uploads/lau.jpg');
        expect(screen.getByRole('img', { name: 'Elefante de Lau' })).toBeInTheDocument();
        // El nombre sigue identificando al autor
        expect(screen.getByRole('link', { name: 'Lau' })).toBeInTheDocument();
    });

    it('shows only the elephant when the API sends no photo', () => {
        const { container } = renderMessage({ message: { ...message, userVisual: { photo: null, avatar: null } } });

        expect(screen.getByRole('img', { name: 'Lau' }).tagName.toLowerCase()).toBe('svg');
        expect(container.querySelector('img')).toBeNull();
        expect(screen.queryByText('L')).not.toBeInTheDocument();
    });

    it('keeps the initial for historical messages without visual data', () => {
        const { container } = renderMessage();

        expect(screen.getByText('L')).toBeInTheDocument();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('shows no avatar on a message grouped with the previous one', () => {
        const { container } = renderMessage({
            message: { ...message, userVisual: { photo: '/uploads/lau.jpg', avatar: null } },
            isGroupedWithPrevious: true,
        });

        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('svg')).toBeNull();
        expect(screen.getByText('Ya está resuelto')).toBeInTheDocument();
    });
});
