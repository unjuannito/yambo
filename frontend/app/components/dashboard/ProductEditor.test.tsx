import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent } from '@testing-library/react';
import ProductEditor from './ProductEditor';
import { productService } from '~/services/productService';
import { familyProductService } from '~/services/familyProductService';
import toast from 'react-hot-toast';

const navigateMock = vi.fn();

vi.mock('react-router', () => ({
    useNavigate: () => navigateMock,
}));

vi.mock('react-hot-toast', () => ({
    default: {
        success: vi.fn(),
        error: vi.fn(),
    },
}));

vi.mock('~/services/productService', () => ({
    productService: {
        getAllProducts: vi.fn(),
        getProductById: vi.fn(),
        createProduct: vi.fn(),
        updateProduct: vi.fn(),
    },
}));

vi.mock('~/services/familyProductService', () => ({
    familyProductService: {
        listFamilyProducts: vi.fn(),
    },
}));

vi.mock('@fortawesome/react-fontawesome', () => ({
    FontAwesomeIcon: () => null,
}));

vi.mock('@dnd-kit/core', () => ({
    DndContext: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    closestCenter: vi.fn(),
    PointerSensor: vi.fn(),
    useSensor: vi.fn(() => ({})),
    useSensors: vi.fn(() => []),
}));

vi.mock('@dnd-kit/sortable', () => ({
    SortableContext: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    useSortable: vi.fn(() => ({
        attributes: {},
        listeners: {},
        setNodeRef: vi.fn(),
        transform: null,
        transition: '',
        isDragging: false,
    })),
    rectSortingStrategy: vi.fn(),
    verticalListSortingStrategy: vi.fn(),
    arrayMove: (arr: any[], from: number, to: number) => {
        const next = [...arr];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        return next;
    },
}));

vi.mock('@dnd-kit/utilities', () => ({
    CSS: { Transform: { toString: () => '' } },
}));

vi.mock('~/components/common/FileUploader', () => ({
    default: () => <div>file-uploader</div>,
}));

vi.mock('~/components/common/forms/InputComponent', () => ({
    default: ({ label, value, onChange }: { label: string; value?: string | number; onChange?: (e: any) => void }) => (
        <label>
            {label}
            <input value={value as any} onChange={(e) => onChange?.(e)} />
        </label>
    ),
}));

vi.mock('~/components/common/forms/SelectComponent', () => ({
    default: ({ label, value, onChange, options }: { label: string; value?: string; onChange?: (e: any) => void; options?: { value: string; label: string }[] }) => (
        <label>
            {label}
            <select value={value} onChange={(e) => onChange?.(e)}>
                {(options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
        </label>
    ),
}));

vi.mock('~/components/common/forms/CheckboxComponent', () => ({
    default: ({
        label,
        checked,
        onChange,
    }: {
        label: string;
        checked?: boolean;
        onChange?: (e: any) => void;
    }) => (
        <label>
            {label}
            <input type="checkbox" checked={checked} onChange={(e) => onChange?.(e)} />
        </label>
    ),
}));

vi.mock('~/components/common/forms/MarkdownEditor', () => ({
    default: ({ value }: { value: string }) => <textarea value={value} readOnly />,
}));

vi.mock('~/components/common/forms/ButtonComponent', () => ({
    default: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
        <button onClick={onClick}>{children}</button>
    ),
}));

const fillName = (name = 'Camiseta nueva') => {
    fireEvent.change(screen.getByLabelText('Nombre del Producto'), { target: { value: name } });
    fireEvent.change(screen.getByLabelText('Colección'), { target: { value: 'fam-1' } });
};

describe('ProductEditor', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(familyProductService.listFamilyProducts).mockResolvedValue({ content: [{ id: 'fam-1', name: 'Sudaderas 2027', status: 'OPEN' }] } as any);
        vi.mocked(productService.getAllProducts).mockResolvedValue({ content: [] } as any);
    });

    it('renders create mode after loading products', async () => {
        render(<ProductEditor mode="create" />);

        await waitFor(() => {
            expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument();
        });

        expect(productService.getAllProducts).toHaveBeenCalledWith(0, 100);
        expect(familyProductService.listFamilyProducts).toHaveBeenCalledWith(0, 200);
    });

    it('handles edit mode without productId by showing error and navigating back', async () => {
        render(<ProductEditor mode="edit" />);

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalled();
        });

        expect(navigateMock).toHaveBeenCalledWith('/mi-espacio/articulos');
        expect(productService.getProductById).not.toHaveBeenCalled();
    });

    it('saves a new product in create mode', async () => {
        vi.mocked(productService.createProduct).mockResolvedValue({ id: 'new-id' } as any);

        render(<ProductEditor mode="create" />);

        await waitFor(() => {
            expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument();
        });

        fillName();
        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => {
            expect(productService.createProduct).toHaveBeenCalled();
            expect(toast.success).toHaveBeenCalledWith('Producto guardado exitosamente');
            expect(navigateMock).toHaveBeenCalledWith('/mi-espacio/articulos');
        });
    });

    it('updates an existing product in edit mode', async () => {
        vi.mocked(productService.getProductById).mockResolvedValue({
            id: 'prod-123',
            name: 'Producto',
            projectId: null,
            familyProductId: 'fam-1',
            active: true,
            basePrice: 15,
            options: [],
            images: [],
            description: 'desc',
        } as any);
        vi.mocked(productService.updateProduct).mockResolvedValue({} as any);

        render(<ProductEditor mode="edit" productId="prod-123" />);

        await waitFor(() => {
            expect(screen.getByText('Editar Producto')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText('Guardar Cambios'));

        await waitFor(() => {
            expect(productService.updateProduct).toHaveBeenCalledWith('prod-123', expect.objectContaining({
                name: 'Producto',
                familyProductId: 'fam-1',
                content: expect.objectContaining({
                    sections: [expect.objectContaining({ type: 'description', markdown: 'desc', enabled: true })],
                }),
            }));
            expect(toast.success).toHaveBeenCalledWith('Producto actualizado exitosamente');
            expect(navigateMock).toHaveBeenCalledWith('/mi-espacio/articulos/prod-123');
        });
    });

    it('shows save error toast when createProduct fails', async () => {
        vi.mocked(productService.createProduct).mockRejectedValue(new Error('save-failed'));

        render(<ProductEditor mode="create" />);

        await waitFor(() => {
            expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument();
        });

        fillName();
        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => {
            expect(productService.createProduct).toHaveBeenCalled();
            expect(toast.error).toHaveBeenCalled();
        });

        expect(navigateMock).not.toHaveBeenCalledWith('/mi-espacio/articulos');
    });

    it('shows save error toast when updateProduct fails in edit mode', async () => {
        vi.mocked(productService.getProductById).mockResolvedValue({
            id: 'prod-123',
            name: 'Producto',
            projectId: null,
            familyProductId: 'fam-1',
            active: true,
            basePrice: 15,
            options: [],
            images: [],
            description: 'desc',
        } as any);
        vi.mocked(productService.updateProduct).mockRejectedValue(new Error('update-failed'));

        render(<ProductEditor mode="edit" productId="prod-123" />);

        await waitFor(() => {
            expect(screen.getByText('Editar Producto')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText('Guardar Cambios'));

        await waitFor(() => {
            expect(productService.updateProduct).toHaveBeenCalled();
            expect(toast.error).toHaveBeenCalled();
        });

        expect(navigateMock).not.toHaveBeenCalledWith('/mi-espacio/articulos/prod-123');
    });

    it('allows configuring options and normalizes text_input options on create', async () => {
        vi.mocked(productService.createProduct).mockResolvedValue({ id: 'new-id' } as any);

        render(<ProductEditor mode="create" />);

        await waitFor(() => {
            expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText('+ Añadir Opción'));
        fireEvent.click(screen.getByText('+ Añadir Valor'));

        fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'text_input' } });

        await waitFor(() => {
            expect(screen.getByLabelText('Precio adicional (€)')).toBeInTheDocument();
        });

        fillName();
        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => {
            expect(productService.createProduct).toHaveBeenCalledWith(
                expect.objectContaining({
                    options: [
                        expect.objectContaining({
                            type: 'text_input',
                            values: undefined,
                        }),
                    ],
                }),
            );
        });
    });

    it('navigates back when initial family products loading fails', async () => {
        vi.mocked(familyProductService.listFamilyProducts).mockRejectedValue(new Error('load-failed'));

        render(<ProductEditor mode="create" />);

        await waitFor(() => {
            expect(toast.error).toHaveBeenCalled();
        });

        expect(navigateMock).toHaveBeenCalledWith('/mi-espacio/articulos');
    });

    it('does not create a product without a name', async () => {
        render(<ProductEditor mode="create" />);
        await waitFor(() => expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument());

        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('El nombre del artículo es obligatorio'));
        expect(productService.createProduct).not.toHaveBeenCalled();
    });

    it('starts a new product with only the description section (no size guide)', async () => {
        vi.mocked(productService.createProduct).mockResolvedValue({ id: 'new-id' } as any);
        render(<ProductEditor mode="create" />);
        await waitFor(() => expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument());

        expect(screen.getByText('+ Guía de tallas')).toBeInTheDocument();
        fillName();
        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => expect(productService.createProduct).toHaveBeenCalled());
        const sent = vi.mocked(productService.createProduct).mock.calls[0][0] as any;
        expect(sent.content.sections.map((sec: any) => sec.type)).toEqual(['description']);
        expect(sent.content.features).toEqual([]);
    });

    it('adds a size guide with the table template, a custom section and features', async () => {
        vi.mocked(productService.createProduct).mockResolvedValue({ id: 'new-id' } as any);
        render(<ProductEditor mode="create" />);
        await waitFor(() => expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument());

        fireEvent.click(screen.getByText('+ Guía de tallas'));
        expect(screen.queryByText('+ Guía de tallas')).not.toBeInTheDocument(); // solo una guía por artículo
        fireEvent.click(screen.getByText('Insertar tabla de tallas'));
        fireEvent.click(screen.getByText('+ Sección libre'));

        fireEvent.click(screen.getByText('Añadir'));
        fireEvent.change(screen.getByLabelText('Texto de la característica'), { target: { value: 'Unisex' } });
        fireEvent.change(screen.getByLabelText('Icono'), { target: { value: 'users' } });

        fillName();
        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => expect(productService.createProduct).toHaveBeenCalled());
        const sent = vi.mocked(productService.createProduct).mock.calls[0][0] as any;
        expect(sent.content.sections.map((sec: any) => sec.type)).toEqual(['description', 'sizeGuide', 'custom']);
        expect(sent.content.sections[1].markdown).toContain('| Medida | S | M | L |');
        expect(sent.content.features).toEqual([{ icon: 'users', label: 'Unisex' }]);
    });

    it('keeps a hidden section in the payload with enabled=false, and can remove it', async () => {
        vi.mocked(productService.getProductById).mockResolvedValue({
            id: 'prod-9', name: 'Gorra', projectId: null, familyProductId: 'fam-1', active: true, basePrice: 5,
            options: [], images: [],
            content: {
                version: 1, features: [],
                sections: [
                    { id: 'd', type: 'description', title: 'Descripción', enabled: true, markdown: 'hola' },
                    { id: 's', type: 'sizeGuide', title: 'Guía de tallas', enabled: true, markdown: '| a |' },
                ],
            },
        } as any);
        vi.mocked(productService.updateProduct).mockResolvedValue({} as any);
        render(<ProductEditor mode="edit" productId="prod-9" />);
        await waitFor(() => expect(screen.getByText('Editar Producto')).toBeInTheDocument());

        // Ocultar la guía (segundo interruptor «Mostrar en la ficha»)
        fireEvent.click(screen.getAllByLabelText('Mostrar en la ficha')[1]);
        expect(screen.getByText(/Sección oculta/)).toBeInTheDocument();
        fireEvent.click(screen.getByText('Guardar Cambios'));

        await waitFor(() => expect(productService.updateProduct).toHaveBeenCalled());
        const sent = vi.mocked(productService.updateProduct).mock.calls[0][1] as any;
        expect(sent.content.sections[1]).toEqual(expect.objectContaining({ type: 'sizeGuide', enabled: false, markdown: '| a |' }));

        // Eliminarla del todo
        fireEvent.click(screen.getAllByTitle('Eliminar sección')[1]);
        expect(screen.getByText('+ Guía de tallas')).toBeInTheDocument();
    });

    it('requires a collection (the database does not accept products without one)', async () => {
        render(<ProductEditor mode="create" />);
        await waitFor(() => expect(screen.getByText('Crear Nuevo Producto')).toBeInTheDocument());

        fireEvent.change(screen.getByLabelText('Nombre del Producto'), { target: { value: 'Sin colección' } });
        fireEvent.click(screen.getByText('Crear Producto'));

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Elige la colección del artículo: es obligatoria'));
        expect(productService.createProduct).not.toHaveBeenCalled();
    });
});
