"use client";

import { useCallback, useEffect, useState } from "react";
import { get, ref, update } from "firebase/database";
import { db } from "@/config/firebase";
import { dataBranch } from "@/common/constant/constant";

interface AppLog {
  id: string;
  timestamp?: string | number;
  level?: string;
  source?: string;
  message?: string;
  stackTrace?: string;
  userId?: string;
  isdelete?: number;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<AppLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const snapshot = await get(ref(db, dataBranch.logs));
      const data = snapshot.exists() ? snapshot.val() : {};
      setLogs(
        Object.keys(data)
          .map((id) => ({ id, ...data[id] }))
          .filter((log) => Number(log.isdelete ?? 0) !== 1)
          .sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || ""))),
      );
    } catch (loadError) {
      console.error("Unable to load logs:", loadError);
      setError("Unable to load logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  const copyLog = async (log: AppLog) => {
    const text = [
      `Time: ${log.timestamp ? new Date(log.timestamp).toLocaleString() : "—"}`,
      `Level: ${log.level || "—"}`,
      `Source: ${log.source || "—"}`,
      `Message: ${log.message || "—"}`,
      `User: ${log.userId || "—"}`,
      log.stackTrace ? `Stack trace:\n${log.stackTrace}` : "",
    ].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Log copied.");
    } catch {
      setError("Unable to copy log. Check clipboard permissions.");
    }
  };

  const deleteLog = async (log: AppLog) => {
    if (!window.confirm("Delete this log? This cannot be undone.")) return;
    setBusyId(log.id);
    setError("");
    try {
      await update(ref(db, `${dataBranch.logs}/${log.id}`), { isdelete: 1 });
      setLogs((current) => current.filter((item) => item.id !== log.id));
      setNotice("Log deleted.");
    } catch (deleteError) {
      console.error("Unable to delete log:", deleteError);
      setError("Unable to delete log.");
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="container mt-4">
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h3 className="mb-0">Logs</h3>
        <button type="button" className="btn btn-outline-primary" onClick={loadLogs}>Refresh</button>
      </div>
      {notice && <div className="alert alert-success py-2">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="table-responsive">
        <table className="table table-bordered table-striped align-middle">
          <thead className="table-dark">
            <tr><th>Time</th><th>Actions</th><th>Level</th><th>Source</th><th>Message</th><th>User</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center">Loading...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={6} className="text-center">No logs found.</td></tr>
            ) : logs.map((log) => (
              <tr key={log.id}>
                <td>{log.timestamp ? new Date(log.timestamp).toLocaleString() : "—"}</td>
                  <td className="text-nowrap">
                  <button type="button" className="btn btn-sm btn-outline-secondary me-2" onClick={() => void copyLog(log)}>Copy</button>
                  <button type="button" className="btn btn-sm btn-outline-danger" disabled={busyId === log.id} onClick={() => void deleteLog(log)}>
                    {busyId === log.id ? "Deleting…" : "Delete"}
                  </button>
                </td>
                <td>{log.level || "—"}</td>
                <td>{log.source || "—"}</td>
                <td>
                  <div>{log.message || "—"}</div>
                  {log.stackTrace && <pre className="small mb-0 mt-2">{log.stackTrace}</pre>}
                </td>
                <td>{log.userId || "—"}</td>
              
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
