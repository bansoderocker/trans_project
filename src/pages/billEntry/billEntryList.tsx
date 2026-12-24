import { Fragment, useEffect, useMemo, useState } from "react";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { get, onValue, ref, update } from "firebase/database";

import { db } from "@/config/firebase";
import {
  dataBranch,
  getUserData,
  MasterType,
} from "@/common/constant/constant";
import { useMasterData } from "@/hook/useMasterData";
import { MasterEntry } from "@/interface";
import { BankTransaction } from "@/interface/bankTransaction";

import {
  Skeleton,
  IconButton,
  Tooltip,
} from "@mui/material";

import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { User } from "firebase/auth";
import { GridRowSelectionModel } from "@mui/x-data-grid";
import UpdatePaymentDialog from "./UpdatePaymentDialog";
import styles from "./billEntryList.module.css";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import * as XLSX from "xlsx";
interface Props {
  onEdit: (id: string) => void;
  onAdd: () => void;
}

const proprietorColors = [
  { background: "#e8f1ff", dot: "#4285f4" },
  { background: "#e6f4ea", dot: "#34a853" },
  { background: "#fef7e0", dot: "#f9ab00" },
  { background: "#fce8e6", dot: "#ea4335" },
  { background: "#f3e8fd", dot: "#a142f4" },
];

const proprietorColorsByName: Record<string, (typeof proprietorColors)[number]> = {
  "tushar roadlines": { background: "#dbeafe", dot: "#1d4ed8" },
  "ajay vijay roadlines": { background: "#dcfce7", dot: "#15803d" },
  testuser: { background: "#ffedd5", dot: "#c2410c" },
};

const getProprietorColor = (name: string) => {
  const knownColor = proprietorColorsByName[name.trim().toLowerCase()];
  if (knownColor) return knownColor;

  const hash = [...name].reduce((value, char) => value + char.charCodeAt(0), 0);
  return proprietorColors[hash % proprietorColors.length];
};

export default function BillEntryList({ onEdit, onAdd }: Props) {
  const [masterTrigger, setMasterTrigger] = useState(false);

  const { entries,refresh } = useMasterData(masterTrigger);

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState("");
  const [groupBy, setGroupBy] = useState<"none" | "party" | "proprietor">("none");
  const [selectedProprietor, setSelectedProprietor] = useState<string | null>(null);
  const [expandedBillGroups, setExpandedBillGroups] = useState<Record<string, boolean>>({});
  const userData: User | null = getUserData();

  // ---------------------------------------------------------
  // Master Lists
  // ---------------------------------------------------------

  const lstProprietor = useMemo(
    () =>
      entries.filter(
        (x: MasterEntry) => x.type === MasterType.Proprietor
      ),
    [entries,refresh]
  );

  const lstParty = useMemo(
    () =>
      entries.filter(
        (x: MasterEntry) => x.type === MasterType.Party
      ),
    [entries,refresh]
  );

  const lstTruck = useMemo(
    () =>
      entries.filter(
        (x: MasterEntry) => x.type === MasterType.Truck
      ),
    [entries,refresh]
  );

  const lstLocation = useMemo(
    () =>
      entries.filter(
        (x: MasterEntry) => x.type === MasterType.Location
      ),
    [entries,refresh]
  );

  // ---------------------------------------------------------
  // Lookup Maps
  // ---------------------------------------------------------

  const proprietorMap = useMemo(
    () =>
      Object.fromEntries(
        lstProprietor.map((x) => [x.id, x.name])
      ),
    [lstProprietor]
  );

  const partyMap = useMemo(
    () =>
      Object.fromEntries(
        lstParty.map((x) => [x.id, x.name])
      ),
    [lstParty]
  );

  const truckMap = useMemo(
    () =>
      Object.fromEntries(
        lstTruck.map((x) => [x.id, x.name])
      ),
    [lstTruck]
  );

  const locationMap = useMemo(
    () =>
      Object.fromEntries(
        lstLocation.map((x) => [x.id, x.name])
      ),
    [lstLocation]
  );

  // ---------------------------------------------------------
  // Load Bills
  // ---------------------------------------------------------

  useEffect(() => {
    setLoading(true);

    const billsRef = ref(db, dataBranch.bill);

    const unsubscribe = onValue(
      billsRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setRows([]);
          setLoading(false);
          return;
        }

        const data = Object.entries(snapshot.val()).flatMap(
          ([id, value]: any) => {
            const particulars = value.particular ?? [];

            return particulars.map(
              (p: any, index: number) => {
                const grandTotal =
                  (p.incomes ?? []).reduce(
                    (
                      total: number,
                      income: any
                    ) =>
                      total +
                      (Number(income.amount) || 0),
                    0
                  ) ?? 0;

                return {
                  id: `${id}_${index}`,
                  recordId: id,

                  billNo: value.billNo,
                  date: value.date,

                  party: value.party,
                  proprietor: value.proprietor,

                  particularDate:
                    p.particularDate ?? "",

                  vehicleNo:
                    p.vehicleNo ?? "",

                  fromLocation:
                    p.fromLocation ?? "",

                  toLocation:
                    p.toLocation ?? "",

                  grandTotal,

                  paymentAmount:
                    p.payment?.amount ?? 0,

                  paymentRemark:
                    p.payment?.remark ?? "",

                  isFullySettled:
                    p.payment?.isFullySettled ?? false,

                  paymentDate:
                    p.payment?.paymentDate ?? "",

                  isTrash:
                    value.isTrash ?? false,

                  particularIndex: index,
                };
              }
            );
          }
        );

        setRows(
          data.filter(
            (f) => !f?.isTrash
          )
        );

        setLoading(false);
      },
      (error) => {
        console.error(error);

        setRows([]);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // ---------------------------------------------------------
  // Columns
  // ---------------------------------------------------------

  const columns: GridColDef[] = [
    {
      field: "action",
      headerName: "Action",
      width: 120,
      sortable: false,

      renderCell: (params) => (
        <>
          <Tooltip title="Edit">
            <IconButton
              color="primary"
              size="small"
              onClick={() =>
                onEdit(params.row.recordId)
              }
            >
              <EditIcon />
            </IconButton>
          </Tooltip>

          <Tooltip title="Delete">
            <IconButton
              color="error"
              size="small"
              onClick={() =>
                handleDelete(params.row.recordId)
              }
            >
              <DeleteIcon />
            </IconButton>
          </Tooltip>
        </>
      ),
    },

    {
      field: "party",
      headerName: "Party",
      width: 180,

      valueGetter: (_, row) =>
        partyMap[row.party] ??
        row.party,
    },

    {
      field: "billNo",
      headerName: "Bill No",
      width: 100,
      renderCell: (params) => {
        const proprietorName = String(
          proprietorMap[params.row.proprietor] ?? params.row.proprietor ?? "",
        );
        const color = getProprietorColor(proprietorName);

        return (
          <Tooltip title={proprietorName ? `Proprietor: ${proprietorName}` : ""}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: 9,
                  height: 9,
                  flex: "0 0 9px",
                  borderRadius: "50%",
                  backgroundColor: color.dot,
                  boxShadow: `0 0 0 3px ${color.background}`,
                }}
              />
              {params.value}
            </span>
          </Tooltip>
        );
      },
    },

    {
      field: "particularDate",
      headerName: "Trip Date",
      width: 120,
    },

    {
      field: "vehicleNo",
      headerName: "Truck",
      width: 170,

      valueGetter: (_, row) =>
        truckMap[row.vehicleNo] ??
        row.vehicleNo,
    },

    {
      field: "fromLocation",
      headerName: "From",
      width: 180,

      valueGetter: (_, row) =>
        locationMap[row.fromLocation] ??
        row.fromLocation,
    },

    {
      field: "toLocation",
      headerName: "To",
      width: 180,

      valueGetter: (_, row) =>
        locationMap[row.toLocation] ??
        row.toLocation,
    },

    {
      field: "grandTotal",
      headerName: "Grand Total",
      width: 140,
      type: "number",
      align: "right",
      headerAlign: "right",

      valueFormatter: (value) =>
        Number(value).toLocaleString(
          "en-IN",
          {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }
        ),
    },

    {
      field: "paymentAmount",
      headerName: "Payment",
      width: 120,
      type: "number",
    },

    {
      field: "paymentRemark",
      headerName: "Remark",
      width: 200,
    },

    {
      field: "isFullySettled",
      headerName: "Settled",
      width: 110,

      renderCell: (params) =>
        params.value ? "Yes" : "No",
    },
  ];

  // ---------------------------------------------------------
  // Search
  // ---------------------------------------------------------

  const filteredRows = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    const matchingRows = rows.filter((row) => {
      if (selectedProprietor && row.proprietor !== selectedProprietor) {
        return false;
      }
      if (!search) return true;

      const party = (
        partyMap[row.party] ?? ""
      ).toLowerCase();

      const proprietor = (
        proprietorMap[row.proprietor] ?? ""
      ).toLowerCase();

      const truck = (
        truckMap[row.vehicleNo] ?? ""
      ).toLowerCase();

      const from = (
        locationMap[row.fromLocation] ?? ""
      ).toLowerCase();

      const to = (
        locationMap[row.toLocation] ?? ""
      ).toLowerCase();

      return (
        String(row.billNo)
          .toLowerCase()
          .includes(search) ||

        String(row.date)
          .toLowerCase()
          .includes(search) ||

        party.includes(search) ||

        proprietor.includes(search) ||

        truck.includes(search) ||

        from.includes(search) ||

        to.includes(search)
      );
    });

    return matchingRows;
  }, [
    rows,
    searchText,
    selectedProprietor,
    partyMap,
    proprietorMap,
    truckMap,
    locationMap,
  ]);

  // ---------------------------------------------------------
  // Row Selection
  // ---------------------------------------------------------

  const [
    rowSelectionModel,
    setRowSelectionModel,
  ] = useState<GridRowSelectionModel>({
    type: "include",
    ids: new Set(),
  });

  const [
    selectedRows,
    setSelectedRows,
  ] = useState<string[]>([]);

  // ---------------------------------------------------------
  // IMPORTANT:
  // Get selected rows correctly for BOTH:
  //
  // type = include
  // type = exclude (Select All)
  // ---------------------------------------------------------

  const getSelectedBillRows = () => {
    const ids = rowSelectionModel.ids;

    if (rowSelectionModel.type === "include") {
      return rows.filter((row) =>
        ids.has(row.id)
      );
    }

    // MUI "exclude" selection model means:
    // ALL rows are selected except IDs in the Set

    return rows.filter(
      (row) => !ids.has(row.id)
    );
  };

  // ---------------------------------------------------------
  // Delete
  // ---------------------------------------------------------

  const handleDelete = async (
    id: string
  ) => {
    const confirmDelete =
      window.confirm(
        "Are you sure you want to delete this bill?"
      );

    if (!confirmDelete) {
      return;
    }

    try {
      await update(
        ref(
          db,
          `${dataBranch.bill}/${id}`
        ),
        {
          isTrash: true,
          modifiedBy:
            userData?.uid ?? null,
          modifiedDate:
            new Date().toISOString(),
        }
      );

      toast.warning(
        "Bill deleted successfully."
      );
    } catch (error) {
      console.error(error);

      toast.warning(
        "Failed to delete bill."
      );
    }
  };

  // ---------------------------------------------------------
  // Update Payment
  // ---------------------------------------------------------

  const [
    paymentOpen,
    setPaymentOpen,
  ] = useState(false);

  const [
    savingPayment,
    setSavingPayment,
  ] = useState(false);

  const handleUpdatePayment = async (
    amount: number,
    remark: string,
    isFullySettled: boolean
  ) => {
    setSavingPayment(true);

    try {
      const selectedBillRows =
        getSelectedBillRows();

      await Promise.all(
        selectedBillRows.map(
          async (row) => {
            const payment = {
              amount,
              remark,
              isFullySettled,

              paymentDate:
                new Date().toISOString(),

              createdBy:
                userData?.uid,

              createdDate:
                new Date().toISOString(),
            };

            const paymentRef =
              ref(
                db,
                `${dataBranch.bill}/${row.recordId}/particular/${row.particularIndex}`
              );

            await update(
              paymentRef,
              {
                payment,
                isFullySettled,
              }
            );
          }
        )
      );

      setPaymentOpen(false);
      setSelectedRows([]);

      // Clear selection
      setRowSelectionModel({
        type: "include",
        ids: new Set(),
      });

      toast.success(
        "Payment updated successfully."
      );
    } catch (error) {
      console.error(error);

      toast.error(
        "Failed to update payment."
      );
    } finally {
      setSavingPayment(false);
    }
  };

  // ---------------------------------------------------------
  // Open Payment Dialog
  // ---------------------------------------------------------

  const handleOpenPaymentDialog =
    () => {
      const selectedBillRows =
        getSelectedBillRows();

      if (
        selectedBillRows.length === 0
      ) {
        toast.warning(
          "Please select at least one record."
        );

        return;
      }

      // Same party validation

      const uniqueParties = [
        ...new Set(
          selectedBillRows.map(
            (r) => r.party
          )
        ),
      ];

      if (
        uniqueParties.length > 1
      ) {
        toast.warning(
          "Please select records belonging to only one party."
        );

        return;
      }

      // Validation for multiple selection

      if (
        selectedBillRows.length > 1
      ) {
        const firstRow =
          selectedBillRows[0];

        const firstIsPaid =
          !!firstRow.paymentAmount ||
          !!firstRow.paymentRemark ||
          !!firstRow.paymentDate;

        if (!firstIsPaid) {
          // All must be unpaid

          const hasPaidRow =
            selectedBillRows.some(
              (r) =>
                !!r.paymentAmount ||
                !!r.paymentRemark ||
                !!r.paymentDate
            );

          if (hasPaidRow) {
            toast.warning(
              "Please select either all unpaid records or records with the same payment."
            );

            return;
          }
        } else {
          // All must have identical payment details

          const isSamePayment =
            selectedBillRows.every(
              (r) =>
                r.paymentAmount ===
                  firstRow.paymentAmount &&
                r.paymentRemark ===
                  firstRow.paymentRemark &&
                r.paymentDate ===
                  firstRow.paymentDate
            );

          if (!isSamePayment) {
            toast.warning(
              "Please select records having the same payment details."
            );

            return;
          }
        }
      }

      setSelectedRows(
        selectedBillRows.map(
          (row) => row.id
        )
      );

      setPaymentOpen(true);
    };

  // ---------------------------------------------------------
  // Export Excel
  // ---------------------------------------------------------

  const handleExportExcel = async () => {
    const selectedBillRows =
      getSelectedBillRows();

    if (
      selectedBillRows.length === 0
    ) {
      toast.warning(
        "Please select at least one record."
      );

      return;
    }

    // ------------------------------------------
    // Validate one Party
    // ------------------------------------------

    const uniqueParties = [
      ...new Set(
        selectedBillRows.map(
          (r) => r.party
        )
      ),
    ];

    console.log("uniqueParties",uniqueParties)
    if (
      uniqueParties.length > 1
    ) {
      toast.warning(
        "Please select records belonging to only one party for Excel export."
      );

      return;
    }

    const firstRow =
      selectedBillRows[0];

    const partyName =
      partyMap[firstRow.party] ??
      firstRow.party ??
      "";

    let bankTransactions: BankTransaction[] = [];
    try {
      const bankTransactionSnapshot = await get(
        ref(db, dataBranch.bankTransaction),
      );
      if (bankTransactionSnapshot.exists()) {
        bankTransactions = Object.entries(
          bankTransactionSnapshot.val() as Record<string, Omit<BankTransaction, "id">>,
        )
          .map(([id, transaction]) => ({ id, ...transaction }))
          .filter((transaction) => transaction.isdeleted !== 1);
      }
    } catch (error) {
      console.error("Failed to load bank transactions for Excel export:", error);
      toast.error("Could not load bank transactions for Excel export.");
      return;
    }

    const workbook = XLSX.utils.book_new();

    const rowsByProprietor = new Map<string, typeof selectedBillRows>();
    selectedBillRows.forEach((row) => {
      const key = row.proprietor ?? "";
      rowsByProprietor.set(key, [...(rowsByProprietor.get(key) ?? []), row]);
    });

    rowsByProprietor.forEach((proprietorRows, proprietorId) => {
      const proprietorName = proprietorMap[proprietorId] ?? proprietorId ?? "";
      type LedgerEntry = {
        date: string;
        entryType: string;
        billNo: string;
        tripDate: string;
        truck: string;
        from: string;
        to: string;
        debit: number;
        credit: number;
        remark: string;
        order: number;
      };
      const ledgerEntries: LedgerEntry[] = [];
      proprietorRows.forEach((row) => {
        const billDate = row.date ?? row.particularDate ?? "";
        ledgerEntries.push({
          date: billDate,
          entryType: "Bill",
          billNo: String(row.billNo ?? ""),
          tripDate: row.particularDate ?? "",
          truck: truckMap[row.vehicleNo] ?? row.vehicleNo ?? "",
          from: locationMap[row.fromLocation] ?? row.fromLocation ?? "",
          to: locationMap[row.toLocation] ?? row.toLocation ?? "",
          debit: Number(row.grandTotal) || 0,
          credit: 0,
          remark: "",
          order: 0,
        });

        const billPayment = Number(row.paymentAmount) || 0;
        if (billPayment > 0) {
          ledgerEntries.push({
            date: row.paymentDate ?? billDate,
            entryType: "Bill Payment",
            billNo: String(row.billNo ?? ""),
            tripDate: row.particularDate ?? "",
            truck: "",
            from: "",
            to: "",
            debit: 0,
            credit: billPayment,
            remark: row.paymentRemark ?? "",
            order: 1,
          });
        }
      });

      bankTransactions
        .filter(
          (transaction) =>
            transaction.party === firstRow.party &&
            transaction.proprietor === proprietorId,
        )
        .forEach((transaction) => {
          ledgerEntries.push({
            date: transaction.paymentDate ?? "",
            entryType: "Payment Received",
            billNo: "",
            tripDate: "",
            truck: "",
            from: "",
            to: "",
            debit: 0,
            credit: Number(transaction.paymentAmount) || 0,
            remark: transaction.remark ?? "",
            order: 1,
          });
        });

      ledgerEntries.sort(
        (a, b) => a.date.localeCompare(b.date) || a.order - b.order,
      );
      let balance = 0;
      const excelRows = ledgerEntries.map((entry, index) => {
        balance += entry.debit - entry.credit;
        return [
          index + 1,
          entry.date,
          entry.entryType,
          entry.billNo,
          entry.tripDate,
          entry.truck,
          entry.from,
          entry.to,
          entry.debit,
          entry.credit,
          balance,
          entry.remark,
        ];
      });
      const debitTotal = ledgerEntries.reduce((total, entry) => total + entry.debit, 0);
      const creditTotal = ledgerEntries.reduce((total, entry) => total + entry.credit, 0);
      const sheetData: any[][] = [
        ["TRANSPORT BILL STATEMENT"],
        [],
        ["Proprietor", proprietorName],
        ["Party", partyName],
        [],
        ["Sr. No.", "Date", "Entry", "Bill No", "Trip Date", "Truck", "From", "To", "Bill Amount", "Payment Received", "Balance", "Remark"],
        ...excelRows,
        [],
        ["", "", "", "", "", "", "", "TOTAL", debitTotal, creditTotal, balance, ""],
      ];
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
      ["A3", "B3", "A4", "B4"].forEach((cell) => {
        if (worksheet[cell]) {
          worksheet[cell].s = {
            ...worksheet[cell].s,
            font: { ...worksheet[cell].s?.font, bold: true },
          };
        }
      });
      // for (let column = 0; column < 11; column++) {
      //   const cell = XLSX.utils.encode_cell({ r: 5, c: column });
      //   if (worksheet[cell]) {
      //     worksheet[cell].s = {
      //       ...worksheet[cell].s,
      //       font: { ...worksheet[cell].s?.font, bold: true },
      //     };
      //   }
      // }
      worksheet["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 11 } },
        { s: { r: 2, c: 1 }, e: { r: 2, c: 11 } },
        { s: { r: 3, c: 1 }, e: { r: 3, c: 11 } },
      ];
      worksheet["!cols"] = [
        { wch: 8 }, { wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 18 },
        { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 25 },
      ];
      for (let row = 6; row < 6 + excelRows.length + 1; row++) {
        const excelRow = row + 1;
        ["I", "J", "K"].forEach((column) => {
          if (worksheet[`${column}${excelRow}`]) {
            worksheet[`${column}${excelRow}`].z = "#,##0.00";
          }
        });
      }
      const baseSheetName =
        proprietorName.replace(/[\\/?*\[\]:]/g, " ").trim().slice(0, 31) ||
        "Proprietor";
      let sheetName = baseSheetName;
      let suffix = 2;
      while (workbook.SheetNames.includes(sheetName)) {
        const suffixText = ` (${suffix++})`;
        sheetName = `${baseSheetName.slice(0, 31 - suffixText.length)}${suffixText}`;
      }
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    });

    // ------------------------------------------
    // File Name
    // ------------------------------------------

    const safePartyName =
      String(partyName)
        .replace(
          /[^a-zA-Z0-9-_ ]/g,
          ""
        )
        .trim()
        .replace(
          /\s+/g,
          "_"
        );

    const fileName =
      `${safePartyName || "Party"}_Bill_Statement.xlsx`;

    XLSX.writeFile(
      workbook,
      fileName
    );

    toast.success(
      "Excel exported successfully."
    );
  };

  // ---------------------------------------------------------
  // Selected rows for Dialog
  // ---------------------------------------------------------

  const selectedBillRows =
    useMemo(() => {
      if (
        rowSelectionModel.type ===
        "include"
      ) {
        return rows.filter((row) =>
          rowSelectionModel.ids.has(
            row.id
          )
        );
      }

      return rows.filter(
        (row) =>
          !rowSelectionModel.ids.has(
            row.id
          )
      );
    }, [
      rowSelectionModel,
      rows,
    ]);

  const groupedRows = useMemo(() => {
    if (groupBy === "none") return [];
    const nameMap = groupBy === "party" ? partyMap : proprietorMap;
    const groupMap = new Map<string, { key: string; label: string; rows: any[] }>();
    filteredRows.forEach((row) => {
      const id = String(groupBy === "party" ? row.party ?? "" : row.proprietor ?? "");
      const label = String((nameMap[id] ?? id) || "Unassigned");
      const key = id || "unassigned";
      const group = groupMap.get(key) ?? { key, label, rows: [] };
      group.rows.push(row);
      groupMap.set(key, group);
    });
    return [...groupMap.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [filteredRows, groupBy, partyMap, proprietorMap]);

  const renderGrid = (gridRows: any[], autoHeight = false) => (
    <DataGrid
      rows={gridRows}
      columns={columns}
      checkboxSelection
      disableRowSelectionOnClick
      rowSelectionModel={rowSelectionModel}
      onRowSelectionModelChange={(newSelection) => {
        const selectedOutsideGroup = selectedBillRows
          .filter((row) => !gridRows.some((groupRow) => groupRow.id === row.id))
          .map((row) => row.id);
        const selectedInGroup = newSelection.type === "exclude"
          ? gridRows.filter((row) => !newSelection.ids.has(row.id)).map((row) => row.id)
          : gridRows.filter((row) => newSelection.ids.has(row.id)).map((row) => row.id);
        setRowSelectionModel({ type: "include", ids: new Set([...selectedOutsideGroup, ...selectedInGroup]) });
      }}
      getRowId={(row) => row.id}
      pageSizeOptions={[10, 25, 50, 100]}
      initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
      autoHeight={autoHeight}
    />
  );

  const renderMobileBillCard = (row: any, showParty: boolean) => {
    const isSelected = selectedBillRows.some((selected) => selected.id === row.id);
    const amountPaid = Number(row.paymentAmount) || 0;
    return (
      <article className={`list-group-item ${styles.mobileBillCard}`} key={row.id}>
        <div className={styles.mobileBillTop}>
          <label className="d-flex align-items-center gap-2 fw-bold mb-0">
            <input type="checkbox" className="form-check-input mt-0" aria-label={`Select bill ${row.billNo}`} checked={isSelected} onChange={(event) => { const nextIds = new Set(selectedBillRows.map((selected) => selected.id)); if (event.target.checked) nextIds.add(row.id); else nextIds.delete(row.id); setRowSelectionModel({ type: "include", ids: nextIds }); }} />
            Bill {row.billNo}
          </label>
          <span className="small text-muted">{row.particularDate}</span>
        </div>
        <div className="small mt-1">{locationMap[row.fromLocation] ?? row.fromLocation} <span aria-hidden="true">→</span> {locationMap[row.toLocation] ?? row.toLocation}</div>
        <div className="d-flex flex-wrap gap-2 mt-2">
          <span className="badge text-bg-light border">Truck: {truckMap[row.vehicleNo] ?? row.vehicleNo}</span>
          {showParty && <span className="badge text-bg-light border">Party: {partyMap[row.party] ?? row.party}</span>}
          <span className={`badge ${row.isFullySettled ? "text-bg-success" : "text-bg-warning"}`}>{row.isFullySettled ? "Settled" : "Outstanding"}</span>
        </div>
        <div className={styles.mobileBillTotals}>
          <span>Total <strong>{Number(row.grandTotal).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
          <span>Paid <strong>{amountPaid.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
        </div>
        {row.paymentRemark && <div className="small text-muted mt-1">Remark: {row.paymentRemark}</div>}
        <div className={styles.mobileBillActions}>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => onEdit(row.recordId)}>Edit</button>
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(row.recordId)}>Delete</button>
        </div>
      </article>
    );
  };

  // ---------------------------------------------------------
  // Render
  // ---------------------------------------------------------

  return (
    <div
      style={{
        height: 650,
        width: "100%",
      }}
    >
      {/* Toolbar */}

      <div className={styles.toolbar}>
        <div className={styles.searchField}>
          <label className="form-label visually-hidden" htmlFor="bill-list-search">
            Search Bill / Party / Truck / From / To
          </label>
          <input
          id="bill-list-search"
          type="search"
          className="form-control"
          placeholder="Search Bill / Party / Truck / From / To"
          value={searchText}
          onChange={(e) =>
            setSearchText(
              e.target.value
            )
          }
        />
        </div>

        <div className={styles.toolbarActions}>
          {/* Add Bill */}

          <button
            type="button"
            className="btn btn-primary"
            onClick={onAdd}
          >
            <span className={styles.fullButtonLabel}>Add Bill</span>
            <span className={styles.shortButtonLabel}>Add</span>
          </button>

          {/* Update Payment */}

          <button
            type="button"
            className="btn btn-success"
            disabled={
              selectedBillRows.length ===
              0
            }
            onClick={
              handleOpenPaymentDialog
            }
          >
            <span className={styles.fullButtonLabel}>Update Payment ({selectedBillRows.length})</span>
            <span className={styles.shortButtonLabel}>Payment ({selectedBillRows.length})</span>
          </button>

          {/* Export Excel */}

          <button
            type="button"
            className="btn btn-primary"
            disabled={
              selectedBillRows.length ===
              0
            }
            onClick={
              handleExportExcel
            }
          >
            <span className={styles.fullButtonLabel}>Export Excel</span>
            <span className={styles.shortButtonLabel}>Export</span>
          </button>
        </div>
      </div>

      <div className="d-flex align-items-center gap-2 mb-3">
        <label className="form-label mb-0" htmlFor="bill-list-group-by">Group by</label>
        <select
          id="bill-list-group-by"
          className="form-select form-select-sm"
          style={{ width: "auto", minWidth: 150 }}
          value={groupBy}
          onChange={(event) => setGroupBy(event.target.value as typeof groupBy)}
        >
          <option value="none">None</option>
          <option value="party">Party</option>
          <option value="proprietor">Proprietor</option>
        </select>
      </div>

      <div
        aria-label="Proprietor color legend"
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px 14px",
          marginBottom: 12,
          fontSize: 13,
        }}
      >
        <strong>Proprietor colors:</strong>
        {lstProprietor.map((proprietor) => {
          const color = getProprietorColor(proprietor.name);
          const isSelected = selectedProprietor === proprietor.id;
          return (
            <button
              type="button"
              key={proprietor.id}
              aria-pressed={isSelected}
              onClick={() =>
                setSelectedProprietor(isSelected ? null : proprietor.id)
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                border: isSelected ? `2px solid ${color.dot}` : "1px solid transparent",
                borderRadius: 16,
                padding: "4px 8px",
                backgroundColor: isSelected ? color.background : "transparent",
                color: "inherit",
                cursor: "pointer",
                font: "inherit",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  backgroundColor: color.dot,
                  boxShadow: `0 0 0 3px ${color.background}`,
                }}
              />
              {proprietor.name}
            </button>
          );
        })}
      </div>

      {/* Grid */}

      {loading ? (
        <>
          <Skeleton
            variant="rounded"
            height={56}
            sx={{
              mb: 1,
            }}
          />

          {Array.from({
            length: 10,
          }).map(
            (_, index) => (
              <Skeleton
                key={index}
                variant="rounded"
                height={48}
                sx={{
                  mb: 1,
                }}
              />
            )
          )}
        </>
      ) : groupBy === "none" ? (
        <>
          <div className={styles.desktopBillGrid}>{renderGrid(filteredRows)}</div>
          <div className={`list-group ${styles.mobileGroupedList}`}>
            {filteredRows.map((row) => renderMobileBillCard(row, true))}
          </div>
        </>
      ) : (
        <>
          <div className={`${styles.desktopGroupedTable} table-responsive`}>
            <table className="table table-bordered table-striped align-middle mb-0">
            <thead className="table-dark">
              <tr>
                <th scope="col"><input type="checkbox" className="form-check-input" aria-label="Select all bills" checked={groupedRows.length > 0 && groupedRows.every((group) => group.rows.every((row) => selectedBillRows.some((selected) => selected.id === row.id)))} onChange={(event) => { const visibleIds = new Set(filteredRows.map((row) => row.id)); const outsideIds = selectedBillRows.filter((row) => !visibleIds.has(row.id)).map((row) => row.id); const visibleIdsSelected = event.target.checked ? filteredRows.map((row) => row.id) : []; setRowSelectionModel({ type: "include", ids: new Set([...outsideIds, ...visibleIdsSelected]) }); }} /></th>
                <th scope="col">Action</th>{groupBy !== "party" && <th scope="col">Party</th>}<th scope="col">Bill No</th><th scope="col">Trip Date</th><th scope="col">Truck</th><th scope="col">From</th><th scope="col">To</th><th scope="col" className="text-end">Grand Total</th><th scope="col">Payment</th><th scope="col">Remark</th><th scope="col">Settled</th>
              </tr>
            </thead>
            <tbody>
              {groupedRows.map((group) => {
                const expanded = expandedBillGroups[group.key] ?? true;
                return <Fragment key={group.key}>
                  <tr className="table-secondary" style={{ cursor: "pointer" }} onClick={() => setExpandedBillGroups((previous) => ({ ...previous, [group.key]: !expanded }))}>
                    <td colSpan={groupBy === "party" ? 11 : 12} className="fw-bold">{expanded ? "▼" : "▶"} {groupBy === "party" ? "Party" : "Proprietor"}: {group.label} ({group.rows.length})</td>
                  </tr>
                  {expanded && group.rows.map((row) => {
                    const proprietorName = String(proprietorMap[row.proprietor] ?? row.proprietor ?? "");
                    const color = getProprietorColor(proprietorName);
                    return <tr key={row.id}>
                      <td><input type="checkbox" className="form-check-input" aria-label={`Select bill ${row.billNo}`} checked={selectedBillRows.some((selected) => selected.id === row.id)} onChange={(event) => { const nextIds = new Set(selectedBillRows.map((selected) => selected.id)); if (event.target.checked) nextIds.add(row.id); else nextIds.delete(row.id); setRowSelectionModel({ type: "include", ids: nextIds }); }} /></td>
                      <td className="text-nowrap"><button type="button" className="btn btn-outline-primary btn-sm me-1" aria-label={`Edit bill ${row.billNo}`} onClick={() => onEdit(row.recordId)}><EditIcon fontSize="small" /></button><button type="button" className="btn btn-outline-danger btn-sm" aria-label={`Delete bill ${row.billNo}`} onClick={() => handleDelete(row.recordId)}><DeleteIcon fontSize="small" /></button></td>
                      {groupBy !== "party" && <td>{partyMap[row.party] ?? row.party}</td>}
                      <td><span className="d-inline-flex align-items-center gap-2"><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: color.dot }} />{row.billNo}</span></td>
                      <td>{row.particularDate}</td><td>{truckMap[row.vehicleNo] ?? row.vehicleNo}</td><td>{locationMap[row.fromLocation] ?? row.fromLocation}</td><td>{locationMap[row.toLocation] ?? row.toLocation}</td>
                      <td className="text-end">{Number(row.grandTotal).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td>{row.paymentAmount}</td><td>{row.paymentRemark}</td><td>{row.isFullySettled ? "Yes" : "No"}</td>
                    </tr>;
                  })}
                </Fragment>;
              })}
            </tbody>
            </table>
          </div>
          <div className={styles.mobileGroupedList}>
            {groupedRows.map((group) => {
              const expanded = expandedBillGroups[group.key] ?? true;
              return <section className="card mb-2" key={`mobile-${group.key}`}>
              <button
                type="button"
                className="btn btn-light text-start fw-bold rounded-0"
                onClick={() => setExpandedBillGroups((previous) => ({ ...previous, [group.key]: !expanded }))}
                aria-expanded={expanded}
              >
                {expanded ? "▼" : "▶"} {groupBy === "party" ? "Party" : "Proprietor"}: {group.label} ({group.rows.length})
              </button>
              {expanded && <div className="list-group list-group-flush">
                {group.rows.map((row) => renderMobileBillCard(row, groupBy === "proprietor"))}
              </div>}
              </section>;
            })}
          </div>
        </>
      )}

      {/* Payment Dialog */}

      <UpdatePaymentDialog
        open={paymentOpen}
        loading={savingPayment}
        selectedRows={
          selectedBillRows
        }
        onClose={() =>
          setPaymentOpen(false)
        }
        onSave={
          handleUpdatePayment
        }
      />
    </div>
  );
}
