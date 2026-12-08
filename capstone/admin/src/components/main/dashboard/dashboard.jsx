import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminQueryKeys,
  fetchDashboardData,
  fetchRequestsData
} from "../../../api/adminQueries";
import "./dashboard.css";
import RequestDetails from "../requests/requestDetails";

function Dashboard({ user }) {
  const queryClient = useQueryClient();

  // Cache dashboard data for one minute when navigating between Admin pages.
  const {
    data: dashboardData,
    isPending,
    error: dashboardError
  } = useQuery({
    queryKey: adminQueryKeys.dashboard,
    queryFn: fetchDashboardData,
    staleTime: 60 * 1000
  });

  const [error, setError] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [saving, setSaving] = useState(false);

  async function openRequestDetails(requestId) {
    try {
      setError("");

      // Reuse the Requests page cache when it is still fresh.
      const requests = await queryClient.fetchQuery({
        queryKey: adminQueryKeys.requests,
        queryFn: fetchRequestsData,
        staleTime: 30 * 1000
      });

      const fullRequest = requests.find(
        (item) => String(item.id) === String(requestId)
      );

      if (!fullRequest) {
        throw new Error("Request not found.");
      }

      setSelectedRequest(fullRequest);
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateRequestStatus(id, newStatus, reason = "", controlNumber = "") {
    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/admin/requests/update_request_status.php",{
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id,
          status: newStatus,
          reason,
          controlNumber,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not update the request.");
      }

      // Update the open details page immediately.
      setSelectedRequest((currentRequest) => {
        if (!currentRequest) return currentRequest;

        return {
          ...currentRequest,
          status: newStatus,
          ...(newStatus === "approved"
            ? { control_number: controlNumber, reject_reason: null }
            : { reject_reason: reason }),
        };
      });

      // An approval/rejection changes counts, requests and calendar events.
      // Invalidation updates the cache and refreshes active pages.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.requests }),
        queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules })
      ]);
    } finally {
      setSaving(false);
    }
  }

  if (isPending) {
    return <p>Loading dashboard...</p>;
  }

  if (!dashboardData) {
    return <p role="alert">{dashboardError?.message || "Could not load dashboard data."}</p>;
  }

  if (selectedRequest) {
    return (
      <RequestDetails
        request={selectedRequest}
        onBack={() => setSelectedRequest(null)}
        onApprove={(id, controlNumber) =>
  updateRequestStatus(id, "approved", "", controlNumber)
}
        onReject={(id, reason) =>
          updateRequestStatus(id, "rejected", reason)
        }
        saving={saving}
      />
    );
  }

  const recentRequests = dashboardData.recent_requests || [];

  function formatReference(request) {
  if (request.status === "approved" && request.control_number) {
    return request.control_number;
  }

  return `REQ-${String(request.id).padStart(6, "0")}`;
}

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back, {user?.name}</p>
        </div>
      </header>

      {(error || dashboardError) && <p role="alert">{error || dashboardError.message}</p>}

      <div className="stats-grid">
        <div className="stat-card">
          <p>Pending Requests</p>
          <h2>{dashboardData.stats.pending_requests}</h2>
        </div>

        <div className="stat-card">
          <p>Approved Requests</p>
          <h2>{dashboardData.stats.approved_requests}</h2>
        </div>

        <div className="stat-card">
          <p>Active Facilities</p>
          <h2>{dashboardData.facilities.active_facilities}</h2>
        </div>
      </div>

      <section className="recent-section">
        <div className="section-header">
          <h2>Recent Requests</h2>
        </div>

        <div className="table-container">
          <table className="requests-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Organization</th>
                <th>Activity</th>
                <th>Facility</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {recentRequests.map((request) => (
                <tr key={request.id}>
                  <td>{formatReference(request)}</td>
                  <td>{request.organization}</td>
                  <td>{request.nature_of_activity}</td>
                  <td>{request.facility}</td>
                  <td>{request.start_datetime}</td>
                  <td>
                    <span
                      className={`request-status request-status--${request.status}`}
                    >
                      {request.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="view-details-btn"
                      onClick={() => openRequestDetails(request.id)}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}

              {recentRequests.length === 0 && (
                <tr>
                  <td colSpan="7">No recent requests found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;