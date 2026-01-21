# U.S. Tax Form Annotation Specification

> **Technical Assessment for Instead - SDE 2 Position**  
> Author: Santhosh Krishna  
> Date: January 2026

---

## 📋 Table of Contents

1. [Executive Summary](#executive-summary)
2. [Problem Statement](#problem-statement)
3. [Data Structure Specification](#data-structure-specification)
4. [Deep Nested Data Reference System](#deep-nested-data-reference-system)
5. [Field Positioning System](#field-positioning-system)
6. [Formatting & Rendering Types](#formatting--rendering-types)
7. [Complete Example](#complete-example)
8. [Implementation Guide](#implementation-guide)
9. [Future Enhancements](#future-enhancements)

---

## Executive Summary

This specification defines a **declarative annotation system** for U.S. tax forms that enables:

- **Precise positioning** of values on any tax form (IRS 1040, W-2, Schedule C, etc.)
- **Type-safe formatting** for currencies, dates, SSNs, and more
- **Deep data binding** to nested taxpayer data structures
- **Cross-platform compatibility** through JSON-based configuration

The goal is to allow developers to create a single annotation file per tax form, which can then be used by any rendering engine to print values in the correct boxes.

---

## Problem Statement

### The Challenge
U.S. tax forms have specific boxes and fields where values must be printed with exact positioning and formatting. When building software to fill these forms:

1. **Positioning varies** across different form versions and years
2. **Formatting rules differ** by field type (currency vs dates vs SSN)
3. **Data sources are nested** deeply within taxpayer records
4. **Multiple forms** need consistent annotation standards

### The Solution
A **JSON-based annotation specification** that decouples:
- **Form layout** (where boxes are located)
- **Data binding** (where values come from)
- **Presentation rules** (how values are formatted)

---

## Data Structure Specification

### Core Schema Overview

```
TaxFormDefinition
├── formId          (unique form identifier)
├── version         (annotation version)
├── metadata        (form metadata)
├── pageDimensions  (coordinate system)
└── pages[]
    ├── pageNumber
    ├── backgroundImageUrl
    └── annotations[]
        ├── id / description
        ├── dataSourcePath   ← Deep nested reference
        ├── position         ← X, Y, Width, Height
        ├── rendering        ← Type, Font, Alignment
        └── validation       ← Optional rules
```

### TypeScript Interfaces

See [tax-form-annotation.ts](./tax-form-annotation.ts) for the complete TypeScript definitions.

### JSON Schema

See [tax-form-annotation.schema.json](./tax-form-annotation.schema.json) for validation schema.

---

## Deep Nested Data Reference System

### The `dataSourcePath` Field

This is the key innovation - a **dot-notation path** that references values from deeply nested taxpayer data.

#### Syntax
```
object.property.nestedProperty.arrayItem[index].field
```

#### Examples

| dataSourcePath | Description |
|----------------|-------------|
| `taxpayer.identity.firstName` | Taxpayer's first name |
| `taxpayer.identity.ssn` | Social Security Number |
| `financials.incomeSources.w2[0].totalWages` | First W-2's total wages |
| `financials.incomeSources.w2.totalWages` | Sum of all W-2 wages (aggregation) |
| `deductions.itemized.charitableDonations.cashContributions` | Cash charitable donations |
| `computed.agi` | Computed Adjusted Gross Income |

### Sample Taxpayer Data Structure

```json
{
  "taxpayer": {
    "identity": {
      "firstName": "John",
      "lastName": "Doe",
      "ssn": "123-45-6789",
      "dateOfBirth": "1985-03-15"
    },
    "address": {
      "street": "123 Main St",
      "city": "San Francisco",
      "state": "CA",
      "zip": "94102"
    }
  },
  "financials": {
    "incomeSources": {
      "w2": [
        {
          "employerName": "Tech Corp",
          "employerEIN": "12-3456789",
          "totalWages": 125000.00,
          "federalWithholding": 25000.00
        }
      ],
      "interest1099": [
        { "payerName": "Bank of America", "amount": 1500.50 }
      ]
    }
  },
  "deductions": {
    "standard": 14600,
    "itemized": {
      "stateLocalTaxes": 10000,
      "charitableDonations": {
        "cashContributions": 5000,
        "propertyContributions": 2000
      }
    }
  }
}
```

### Path Resolution Algorithm

```typescript
function resolveDataPath(data: any, path: string): any {
  const segments = path.split('.');
  let current = data;
  
  for (const segment of segments) {
    // Handle array notation: "w2[0]"
    const arrayMatch = segment.match(/^(\w+)\[(\d+)\]$/);
    
    if (arrayMatch) {
      const [, prop, index] = arrayMatch;
      current = current?.[prop]?.[parseInt(index)];
    } else if (Array.isArray(current?.[segment])) {
      // Aggregate arrays (sum for numbers)
      current = current[segment].reduce((sum, item) => 
        typeof item === 'number' ? sum + item : item, 0);
    } else {
      current = current?.[segment];
    }
    
    if (current === undefined) return null;
  }
  
  return current;
}
```

---

## Field Positioning System

### Coordinate System

| Property | Type | Description |
|----------|------|-------------|
| `x` | number | Left edge position from page origin |
| `y` | number | Top edge position from page origin |
| `width` | number | Width of the annotation box |
| `height` | number | Height of the annotation box |

### Units of Measurement

The `pageDimensions.unit` property defines the coordinate system:

| Unit | Description | Standard Use Case |
|------|-------------|-------------------|
| `pt` | Points (1/72 inch) | **Recommended** - PDF standard |
| `px` | Pixels | Screen display at specific DPI |
| `mm` | Millimeters | International printing |
| `in` | Inches | Alternative for US forms |

### Standard Page Sizes

| Form Type | Width | Height | Unit |
|-----------|-------|--------|------|
| Letter (US) | 612 | 792 | pt |
| Letter (US) | 8.5 | 11 | in |
| A4 | 595 | 842 | pt |

### Position Example

```json
{
  "position": {
    "x": 450,
    "y": 120,
    "width": 100,
    "height": 14
  }
}
```

This places a box:
- **450pt from the left** edge
- **120pt from the top** edge
- **100pt wide** × **14pt tall**

---

## Formatting & Rendering Types

### Supported Rendering Types

| Type | Description | formatString Examples |
|------|-------------|----------------------|
| `text` | Plain text | N/A |
| `currency` | Monetary values | `"USD"`, `"$0,0.00"` |
| `date` | Date values | `"MM-DD-YYYY"`, `"YYYY-MM-DD"` |
| `boolean_check` | Checkbox (✓ or blank) | `"X"`, `"✓"`, `""` |
| `ssn` | Social Security Number | `"XXX-XX-XXXX"`, `"*****XXXX"` |
| `ein` | Employer ID Number | `"XX-XXXXXXX"` |
| `phone` | Phone numbers | `"(XXX) XXX-XXXX"` |
| `percentage` | Percentage values | `"0.00%"` |
| `integer` | Whole numbers | `"0,0"` |

### Rendering Properties

```typescript
interface RenderingConfig {
  type: RenderingType;
  fontFamily?: string;        // Default: "Courier"
  fontSize?: number;          // Default: 10
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  color?: string;             // Hex color: "#000000"
  alignment?: 'left' | 'right' | 'center';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  formatString?: string;      // Type-specific format
  overflow?: 'truncate' | 'wrap' | 'shrink';
  textTransform?: 'none' | 'uppercase' | 'lowercase';
}
```

### Formatting Examples

#### Currency
```json
{
  "type": "currency",
  "formatString": "USD",
  "alignment": "right"
}
// Input: 125000.50 → Output: "125,000.50"
```

#### Date
```json
{
  "type": "date",
  "formatString": "MM-DD-YYYY"
}
// Input: "1985-03-15" → Output: "03-15-1985"
```

#### SSN (Masked)
```json
{
  "type": "ssn",
  "formatString": "***-**-XXXX"
}
// Input: "123-45-6789" → Output: "***-**-6789"
```

---

## Complete Example

### IRS Form 1040 (2024) - Page 1 Annotation

```json
{
  "formId": "IRS_1040_2024",
  "version": "1.0.0",
  "metadata": {
    "title": "U.S. Individual Income Tax Return",
    "taxYear": 2024,
    "irsRevision": "2024-01"
  },
  "pageDimensions": {
    "width": 612,
    "height": 792,
    "unit": "pt"
  },
  "pages": [
    {
      "pageNumber": 1,
      "backgroundImageUrl": "https://cdn.example.com/forms/1040_2024_p1.pdf",
      "annotations": [
        {
          "id": "taxpayer_first_name",
          "description": "Your first name and middle initial",
          "dataSourcePath": "taxpayer.identity.firstName",
          "position": { "x": 72, "y": 140, "width": 144, "height": 14 },
          "rendering": {
            "type": "text",
            "fontSize": 10,
            "alignment": "left",
            "textTransform": "uppercase"
          }
        },
        {
          "id": "taxpayer_last_name",
          "description": "Last name",
          "dataSourcePath": "taxpayer.identity.lastName",
          "position": { "x": 220, "y": 140, "width": 180, "height": 14 },
          "rendering": {
            "type": "text",
            "fontSize": 10,
            "alignment": "left",
            "textTransform": "uppercase"
          }
        },
        {
          "id": "taxpayer_ssn",
          "description": "Your social security number",
          "dataSourcePath": "taxpayer.identity.ssn",
          "position": { "x": 470, "y": 140, "width": 100, "height": 14 },
          "rendering": {
            "type": "ssn",
            "fontSize": 10,
            "alignment": "center",
            "formatString": "XXX-XX-XXXX"
          }
        },
        {
          "id": "line_1a_wages",
          "description": "Line 1a - Total wages, salaries, tips",
          "dataSourcePath": "financials.incomeSources.w2.totalWages",
          "position": { "x": 470, "y": 280, "width": 100, "height": 12 },
          "rendering": {
            "type": "currency",
            "fontSize": 9,
            "alignment": "right",
            "formatString": "USD"
          }
        },
        {
          "id": "presidential_campaign_you",
          "description": "Presidential Election Fund - You",
          "dataSourcePath": "elections.presidentialFund.taxpayer",
          "position": { "x": 424, "y": 170, "width": 10, "height": 10 },
          "rendering": {
            "type": "boolean_check",
            "formatString": "X",
            "alignment": "center"
          }
        }
      ]
    }
  ]
}
```

---

## Implementation Guide

### How to Use This Specification

#### Step 1: Create Form Annotation
```javascript
// Load form annotation
const formAnnotation = require('./annotations/IRS_1040_2024.json');
```

#### Step 2: Load Taxpayer Data
```javascript
// Taxpayer data from your database/API
const taxpayerData = await getTaxpayerData(userId, taxYear);
```

#### Step 3: Resolve Values & Render
```javascript
function renderTaxForm(annotation, data) {
  const canvas = createPDFCanvas(annotation.pageDimensions);
  
  for (const page of annotation.pages) {
    // Load background form image
    canvas.loadBackground(page.backgroundImageUrl);
    
    for (const field of page.annotations) {
      // Resolve value from nested data
      const value = resolveDataPath(data, field.dataSourcePath);
      
      // Format the value
      const formatted = formatValue(value, field.rendering);
      
      // Print at position
      canvas.drawText(formatted, field.position, field.rendering);
    }
  }
  
  return canvas.toPDF();
}
```

### Rendering Engine Pseudo-code

```typescript
class TaxFormRenderer {
  render(annotation: TaxFormDefinition, data: TaxpayerData): PDF {
    const doc = new PDFDocument({
      size: [annotation.pageDimensions.width, annotation.pageDimensions.height]
    });
    
    for (const page of annotation.pages) {
      if (page.backgroundImageUrl) {
        doc.image(page.backgroundImageUrl, 0, 0);
      }
      
      for (const field of page.annotations) {
        const rawValue = this.resolvePath(data, field.dataSourcePath);
        const formatted = this.format(rawValue, field.rendering);
        
        doc.font(field.rendering.fontFamily || 'Courier')
           .fontSize(field.rendering.fontSize || 10)
           .text(formatted, field.position.x, field.position.y, {
             width: field.position.width,
             height: field.position.height,
             align: field.rendering.alignment || 'left'
           });
      }
      
      doc.addPage();
    }
    
    return doc;
  }
}
```

---

## Future Enhancements

### 1. **Conditional Fields**
Add logic for fields that depend on other values:
```json
{
  "condition": {
    "if": "deductions.itemized.total > deductions.standard",
    "then": "show",
    "else": "hide"
  }
}
```

### 2. **Calculated Fields**
Support computed values within annotations:
```json
{
  "dataSourcePath": "@computed",
  "calculation": "financials.incomeSources.w2.totalWages + financials.incomeSources.interest1099.amount"
}
```

### 3. **Multi-Instance Forms**
Handle forms that repeat (multiple W-2s):
```json
{
  "repeatForEach": "financials.incomeSources.w2",
  "annotations": [...]
}
```

### 4. **Accessibility Metadata**
Include ARIA labels for screen readers:
```json
{
  "accessibility": {
    "label": "Taxpayer First Name",
    "description": "Enter your legal first name as shown on your Social Security card"
  }
}
```

---

## Design Decisions

### Why JSON?
- **Human-readable** - Easy for tax professionals and developers to understand
- **Tool support** - Works with any programming language
- **Validation** - JSON Schema provides automatic validation
- **Version control** - Easy to diff and track changes

### Why Points (pt) as Default Unit?
- **PDF standard** - Points are the native unit for PDF documents
- **Precision** - 72 points per inch provides sufficient accuracy
- **Consistency** - Most form templates use point-based coordinates

---

## License

This specification is provided for the Instead technical assessment.

---

*Built with ❤️ for Instead's mission to revolutionize the tax industry*
