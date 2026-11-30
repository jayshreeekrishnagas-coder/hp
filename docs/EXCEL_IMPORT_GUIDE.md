# Excel Import Guide for 8,000 Existing Customers
## Project: Shree Krishna Gas Agency

The owner can seamlessly migrate approximately 8,000 existing customer records from Excel into the Shree Krishna Gas Agency management system without manual data entry.

---

## 1. Supported File Formats
- Microsoft Excel (`.xlsx`)
- Workbook can contain single or multiple sheets.

---

## 2. Recommended Excel Column Headers
Your Excel sheet can have any column header names. The built-in interactive column mapper allows you to map your Excel headers to the application fields:

| Application Field | Description | Compulsory? | Example Excel Header |
|---|---|---|---|
| **Customer Name** | Full name of consumer | **Yes** | `Customer Name`, `Name`, `Consumer Name` |
| **Mobile Number** | 10-digit mobile number | **Yes** | `Mobile`, `Contact`, `Phone Number` |
| **Gas Connection Number** | LPG Connection number | **Yes** | `LPG ID`, `Connection No`, `Consumer ID` |
| Consumer Number | Alternate consumer ID | No | `Consumer No`, `SV Number` |
| Connection Type | 14.2kg / 19kg / Ujjwala | No | `Type`, `Connection Type` |
| Village / City | Customer locality | No (Defaults to Agency City) | `City`, `Village`, `Town` |
| District | Administrative district | No (Defaults to Agency District) | `District` |
| PIN Code | 6-digit postal code | No (Defaults to Agency PIN) | `PIN`, `Postal Code` |

---

## 3. Step-by-Step Import Procedure

1. Open the application on your Android device.
2. From the **Dashboard**, tap **Import Excel** (or navigate to **Settings** -> **Import Customers from Excel**).
3. Tap **Choose Excel File (.xlsx)** and select your file from device storage or Google Drive.
4. The system will inspect your workbook and display the detected columns.
5. In **Step 2 (Map Columns)**, select which Excel header matches **Customer Name**, **Mobile Number**, and **Gas Connection Number**.
6. Tap **Preview Mapped Data (First 20 Rows)**.
7. Verify that the rows show green checkmarks and that no duplicate connection numbers exist.
8. Tap **Execute Batch Import**.
9. The backend processes the import in batches of 100 records and atomically generates sequential Customer IDs (`SKG-10001`, `SKG-10002`...).
10. Once completed, a summary displays the total imported records, duplicates skipped, and any failed rows.

---

## 4. Duplicate Detection & Data Safety Rules
- **Gas Connection Numbers**: Must be unique across active agency customers. If a connection number already exists in the live database or is repeated within the Excel file, it is flagged as duplicate to prevent double entries.
- **Mobile Numbers**: Mobile numbers may be shared across family members with multiple connections. Mobile duplicate matches trigger a warning but do **not** block customer registration.
- **Failed Rows**: No rows are ever silently dropped. If any row is missing a required name or has an invalid mobile number, it is recorded in the import job and can be downloaded as an Excel error report.
- **Documents**: Customer records can be imported first; their identity documents, photographs, and KYC forms can be captured and uploaded later at any time.
