import React from 'react';
import { render, screen } from '@testing-library/react';
import InspectionTicketPrint, { InspectionTicketPrintProps } from '@/features/tickets/components/templates/InspectionTicketTemplate';
import '@testing-library/jest-dom';

// Mock dayjs if needed, or rely on real implementation
jest.mock('dayjs', () => () => ({
    format: () => '2023-10-01'
}));

describe('InspectionTicketTemplate', () => {
    const mockData: InspectionTicketPrintProps['data'] = {
        projectName: 'Test Project',
        customerName: 'Test Customer',
        regionName: 'Test Region',
        publicationTime: '2023-10-01T10:00:00Z',
        maintenanceTargets: [
            { targetName: 'Server1', targetIp: '192.168.1.1' },
            { targetName: 'Server2', targetIp: '192.168.1.2' }
        ],
        operationContent: 'Test Operation'
    };

    test('renders only region name (not customer name) in the customer cell', () => {
        render(<InspectionTicketPrint data={mockData} />);
        
        // Should find "Test Region" in a td
        const regionCell = screen.getByText((content, element) => {
            return element?.tagName.toLowerCase() === 'td' && 
                   content === 'Test Region';
        });
        expect(regionCell).toBeInTheDocument();

        // Should NOT find "Test Customer" in the same cell
        // We look for the cell that contains "Test Region" and check it doesn't have "Test Customer"
        expect(regionCell).not.toHaveTextContent('Test Customer');
    });

    test('renders empty cell when region is missing', () => {
        const dataWithoutRegion = { ...mockData, regionName: undefined };
        render(<InspectionTicketPrint data={dataWithoutRegion} />);
        
        // Find the cell next to "客户名称"
        const customerLabel = screen.getByText('客户名称');
        const valueCell = customerLabel.nextElementSibling;
        
        expect(valueCell).toHaveTextContent('');
        expect(valueCell).not.toHaveTextContent('Test Customer');
    });
});
