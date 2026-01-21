export type Unit = 'pt' | 'px' | 'mm' | 'in';
export type Alignment = 'left' | 'right' | 'center';
export type VerticalAlignment = 'top' | 'middle' | 'bottom';
export type FontWeight = 'normal' | 'bold';
export type FontStyle = 'normal' | 'italic';
export type TextTransform = 'none' | 'uppercase' | 'lowercase';
export type OverflowBehavior = 'truncate' | 'wrap' | 'shrink';
export type RenderingType =
    | 'text'
    | 'currency'
    | 'date'
    | 'boolean_check'
    | 'ssn'
    | 'ein'
    | 'phone'
    | 'percentage'
    | 'integer';
// =============================================================================
// TAX FORM DEFINITION (ROOT)
// =============================================================================
export interface TaxFormDefinition {
    formId: string; //"IRS_1040_2024"
    version: string; // Semantic versioning, e.g., "1.0.0"
    metadata?: TaxFormMetadata; 
    pageDimensions: PageDimensions;
    pages: TaxFormPage[];
}

export interface TaxFormMetadata {
    title: string;
    taxYear: number;
    irsRevision?: string;
    description?: string;
    keywords?: string[];
}

export interface PageDimensions {
    width: number;
    height: number;
    unit: Unit;
}

// =============================================================================
// PAGE DEFINITION
// =============================================================================
export interface TaxFormPage {
    pageNumber: number;
    backgroundImageUrl?: string;
    title?: string;
    annotations: FieldAnnotation[];
}

// =============================================================================
// FIELD ANNOTATION
// =============================================================================
export interface FieldAnnotation {
    id: string;
    description?: string;

    /**
     * Dot-notation path to the value in the taxpayer data.
     * 
     * SYNTAX:
     * - Simple: "taxpayer.firstName"
     * - Nested: "financials.incomeSources.w2.totalWages"
     * - Array item: "w2Forms[0].wages"
     * - Array aggregation: "w2Forms.wages" (sums all wages)
    */
    dataSourcePath: string;
    position: Position;
    rendering: RenderingConfig;
    validation?: ValidationRules;

    /**
     * Optional conditional logic for showing/hiding this field.
    */
    condition?: string; //"deductions.type === 'itemized'"
}

export interface Position {
    x: number;
    y: number;
    width: number;
    height: number;
}

// =============================================================================
// RENDERING CONFIGURATION
// =============================================================================

export interface RenderingConfig {
    type: RenderingType;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: FontWeight;
    fontStyle?: FontStyle;
    color?: string;
    alignment?: Alignment;
    verticalAlign?: VerticalAlignment;
    /**
     * Type-specific format string:
     * - currency: "USD", "$0,0.00"
     * - date: "MM-DD-YYYY", "YYYY-MM-DD", "MM/DD/YY"
     * - ssn: "XXX-XX-XXXX" (full), "***-**-XXXX" (masked)
     * - ein: "XX-XXXXXXX"
     * - boolean_check: "X", "✓", "●"
     */
    formatString?: string;
    overflow?: OverflowBehavior;
    textTransform?: TextTransform;
    letterSpacing?: number;
}

// =============================================================================
// VALIDATION (OPTIONAL)
// =============================================================================

export interface ValidationRules {
    required?: boolean;
    maxLength?: number;
    minValue?: number;
    maxValue?: number;
    pattern?: string;
    errorMessage?: string;
}

// =============================================================================
// SAMPLE TAXPAYER DATA STRUCTURE
// =============================================================================
export interface TaxpayerData {
    taxpayer: {
        identity: {
            firstName: string;
            middleInitial?: string;
            lastName: string;
            ssn: string;
            dateOfBirth: string;
        };
        address: {
            street: string;
            apartment?: string;
            city: string;
            state: string;
            zip: string;
            country?: string;
        };
        contact?: {
            phone?: string;
            email?: string;
        };
    };
    spouse?: {
        identity: {
            firstName: string;
            lastName: string;
            ssn: string;
        };
    };
    dependents?: Array<{
        firstName: string;
        lastName: string;
        ssn: string;
        relationship: string;
        monthsLived: number;
    }>;
    financials: {
        incomeSources: {
            w2: Array<{
                employerName: string;
                employerEIN: string;
                totalWages: number;
                federalWithholding: number;
                stateWithholding?: number;
                socialSecurityWages?: number;
                medicareWages?: number;
            }>;
            interest1099: Array<{
                payerName: string;
                amount: number;
            }>;
            dividends1099: Array<{
                payerName: string;
                ordinaryDividends: number;
                qualifiedDividends: number;
            }>;
            selfEmployment?: {
                grossReceipts: number;
                expenses: number;
                netProfit: number;
            };
        };
        adjustments?: {
            studentLoanInterest?: number;
            hsaDeduction?: number;
            iraDeduction?: number;
        };
    };
    deductions: {
        type: 'standard' | 'itemized';
        standard?: number;
        itemized?: {
            medicalExpenses?: number;
            stateLocalTaxes?: number;
            realEstateTaxes?: number;
            mortgageInterest?: number;
            charitableDonations?: {
                cashContributions?: number;
                propertyContributions?: number;
            };
        };
    };
    credits?: {
        childTaxCredit?: number;
        educationCredits?: number;
        earnedIncomeCredit?: number;
    };
    elections?: {
        presidentialFund?: {
            taxpayer: boolean;
            spouse?: boolean;
        };
    };
    computed?: {
        totalIncome?: number;
        agi?: number;
        taxableIncome?: number;
        totalTax?: number;
        refundDue?: number;
        amountOwed?: number;
    };
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================
export function resolveDataPath(data: Record<string, any>, path: string): any {
    const segments = path.split('.');
    let current: any = data;

    for (const segment of segments) {
        if (current === null || current === undefined) {
            return undefined;
        }

        // Handle array index notation: "w2[0]"
        const arrayMatch = segment.match(/^(\w+)\[(\d+)\]$/);

        if (arrayMatch) {
            const [, propName, indexStr] = arrayMatch;
            const index = parseInt(indexStr, 10);
            current = current[propName]?.[index];
        }
        // Handle array aggregation: if property is an array of objects, sum numeric values
        else if (Array.isArray(current[segment])) {
            // If it's an array of numbers, sum them
            if (current[segment].every((item: any) => typeof item === 'number')) {
                return current[segment].reduce((sum: number, val: number) => sum + val, 0);
            }
            // Otherwise, return the array for further resolution
            current = current[segment];
        }
        else {
            current = current[segment];
        }
    }

    return current;
}

/**
 * Formats a value according to the rendering configuration.
 * 
 * @param value - The raw value to format
 * @param config - Rendering configuration
 * @returns Formatted string ready for printing
 */
export function formatValue(value: any, config: RenderingConfig): string {
    if (value === null || value === undefined) {
        return '';
    }

    switch (config.type) {
        case 'text':
            let text = String(value);
            if (config.textTransform === 'uppercase') text = text.toUpperCase();
            if (config.textTransform === 'lowercase') text = text.toLowerCase();
            return text;

        case 'currency':
            const num = typeof value === 'number' ? value : parseFloat(value);
            if (isNaN(num)) return '';
            // Format with commas and 2 decimal places
            return num.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        case 'date':
            const date = new Date(value);
            if (isNaN(date.getTime())) return '';
            const format = config.formatString || 'MM-DD-YYYY';
            return formatDate(date, format);

        case 'boolean_check':
            const checkChar = config.formatString || 'X';
            return value ? checkChar : '';

        case 'ssn':
            // Handle masking: "***-**-XXXX" format means mask first 5 digits
            const ssn = String(value).replace(/\D/g, '');
            if (ssn.length !== 9) return value;
            const mask = config.formatString || 'XXX-XX-XXXX';
            if (mask.includes('*')) {
                return `***-**-${ssn.slice(5)}`;
            }
            return `${ssn.slice(0, 3)}-${ssn.slice(3, 5)}-${ssn.slice(5)}`;

        case 'ein':
            const ein = String(value).replace(/\D/g, '');
            if (ein.length !== 9) return value;
            return `${ein.slice(0, 2)}-${ein.slice(2)}`;

        case 'phone':
            const phone = String(value).replace(/\D/g, '');
            if (phone.length === 10) {
                return `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}`;
            }
            return value;

        case 'percentage':
            const pct = typeof value === 'number' ? value : parseFloat(value);
            if (isNaN(pct)) return '';
            return `${(pct * 100).toFixed(2)}%`;

        case 'integer':
            const int = typeof value === 'number' ? Math.round(value) : parseInt(value);
            if (isNaN(int)) return '';
            return int.toLocaleString('en-US');

        default:
            return String(value);
    }
}

/**
 * Helper function to format dates according to a format string.
 */
function formatDate(date: Date, format: string): string {
    const pad = (n: number) => n.toString().padStart(2, '0');

    const replacements: Record<string, string> = {
        'YYYY': date.getFullYear().toString(),
        'YY': date.getFullYear().toString().slice(-2),
        'MM': pad(date.getMonth() + 1),
        'DD': pad(date.getDate()),
    };

    let result = format;
    for (const [key, value] of Object.entries(replacements)) {
        result = result.replace(key, value);
    }

    return result;
}

// =============================================================================
// EXAMPLE USAGE
// =============================================================================

/**
 * Example: Complete IRS Form 1040 (2024) Annotation - Page 1
 */
export const exampleFormAnnotation: TaxFormDefinition = {
    formId: "IRS_1040_2024",
    version: "1.0.0",
    metadata: {
        title: "U.S. Individual Income Tax Return",
        taxYear: 2024,
        irsRevision: "2024-01",
        description: "Form 1040 for tax year 2024",
        keywords: ["individual", "income tax", "1040"]
    },
    pageDimensions: {
        width: 612,
        height: 792,
        unit: "pt"
    },
    pages: [
        {
            pageNumber: 1,
            title: "Form 1040 - Page 1",
            backgroundImageUrl: "https://example.com/forms/f1040_2024_p1.pdf",
            annotations: [
                // Header - Taxpayer Information
                {
                    id: "taxpayer_first_name",
                    description: "Your first name and middle initial",
                    dataSourcePath: "taxpayer.identity.firstName",
                    position: { x: 72, y: 140, width: 144, height: 14 },
                    rendering: {
                        type: "text",
                        fontSize: 10,
                        fontFamily: "Courier",
                        alignment: "left",
                        textTransform: "uppercase"
                    },
                    validation: { required: true, maxLength: 20 }
                },
                {
                    id: "taxpayer_last_name",
                    description: "Last name",
                    dataSourcePath: "taxpayer.identity.lastName",
                    position: { x: 220, y: 140, width: 180, height: 14 },
                    rendering: {
                        type: "text",
                        fontSize: 10,
                        alignment: "left",
                        textTransform: "uppercase"
                    },
                    validation: { required: true, maxLength: 35 }
                },
                {
                    id: "taxpayer_ssn",
                    description: "Your social security number",
                    dataSourcePath: "taxpayer.identity.ssn",
                    position: { x: 470, y: 140, width: 100, height: 14 },
                    rendering: {
                        type: "ssn",
                        fontSize: 10,
                        alignment: "center",
                        formatString: "XXX-XX-XXXX"
                    },
                    validation: { required: true }
                },
                // Address
                {
                    id: "taxpayer_address_street",
                    description: "Home address (number and street)",
                    dataSourcePath: "taxpayer.address.street",
                    position: { x: 72, y: 168, width: 350, height: 14 },
                    rendering: {
                        type: "text",
                        fontSize: 10,
                        alignment: "left",
                        textTransform: "uppercase"
                    }
                },
                {
                    id: "taxpayer_address_city",
                    description: "City, town or post office",
                    dataSourcePath: "taxpayer.address.city",
                    position: { x: 72, y: 196, width: 200, height: 14 },
                    rendering: {
                        type: "text",
                        fontSize: 10,
                        alignment: "left",
                        textTransform: "uppercase"
                    }
                },
                {
                    id: "taxpayer_address_state",
                    description: "State",
                    dataSourcePath: "taxpayer.address.state",
                    position: { x: 280, y: 196, width: 30, height: 14 },
                    rendering: {
                        type: "text",
                        fontSize: 10,
                        alignment: "center",
                        textTransform: "uppercase"
                    }
                },
                {
                    id: "taxpayer_address_zip",
                    description: "ZIP code",
                    dataSourcePath: "taxpayer.address.zip",
                    position: { x: 320, y: 196, width: 60, height: 14 },
                    rendering: {
                        type: "text",
                        fontSize: 10,
                        alignment: "left"
                    }
                },
                // Presidential Election Fund
                {
                    id: "presidential_campaign_taxpayer",
                    description: "Presidential Election Campaign - You",
                    dataSourcePath: "elections.presidentialFund.taxpayer",
                    position: { x: 424, y: 170, width: 10, height: 10 },
                    rendering: {
                        type: "boolean_check",
                        formatString: "X",
                        alignment: "center"
                    }
                },
                // Income Section
                {
                    id: "line_1a_total_wages",
                    description: "Line 1a - Total amount from Form(s) W-2, box 1",
                    dataSourcePath: "financials.incomeSources.w2.totalWages",
                    position: { x: 470, y: 280, width: 100, height: 12 },
                    rendering: {
                        type: "currency",
                        fontSize: 9,
                        alignment: "right",
                        formatString: "USD"
                    }
                },
                {
                    id: "line_2a_tax_exempt_interest",
                    description: "Line 2a - Tax-exempt interest",
                    dataSourcePath: "financials.incomeSources.taxExemptInterest",
                    position: { x: 350, y: 296, width: 80, height: 12 },
                    rendering: {
                        type: "currency",
                        fontSize: 9,
                        alignment: "right"
                    }
                },
                {
                    id: "line_2b_taxable_interest",
                    description: "Line 2b - Taxable interest",
                    dataSourcePath: "financials.incomeSources.interest1099.amount",
                    position: { x: 470, y: 296, width: 100, height: 12 },
                    rendering: {
                        type: "currency",
                        fontSize: 9,
                        alignment: "right"
                    }
                }
            ]
        }
    ]
};

/**
 * Example taxpayer data for testing
 */
export const exampleTaxpayerData: TaxpayerData = {
    taxpayer: {
        identity: {
            firstName: "John",
            middleInitial: "M",
            lastName: "Doe",
            ssn: "123-45-6789",
            dateOfBirth: "1985-03-15"
        },
        address: {
            street: "123 Main Street",
            apartment: "Apt 4B",
            city: "San Francisco",
            state: "CA",
            zip: "94102"
        },
        contact: {
            phone: "4155551234",
            email: "john.doe@email.com"
        }
    },
    financials: {
        incomeSources: {
            w2: [
                {
                    employerName: "Tech Corporation Inc",
                    employerEIN: "12-3456789",
                    totalWages: 125000.00,
                    federalWithholding: 25000.00,
                    stateWithholding: 8750.00,
                    socialSecurityWages: 125000.00,
                    medicareWages: 125000.00
                }
            ],
            interest1099: [
                { payerName: "Bank of America", amount: 1500.50 },
                { payerName: "Chase Bank", amount: 250.00 }
            ],
            dividends1099: [
                { payerName: "Vanguard", ordinaryDividends: 3000.00, qualifiedDividends: 2500.00 }
            ]
        },
        adjustments: {
            studentLoanInterest: 2500.00,
            hsaDeduction: 3650.00
        }
    },
    deductions: {
        type: "standard",
        standard: 14600
    },
    elections: {
        presidentialFund: {
            taxpayer: true
        }
    },
    computed: {
        totalIncome: 129750.50,
        agi: 123600.50,
        taxableIncome: 109000.50,
        totalTax: 18500.00,
        refundDue: 6500.00
    }
};
