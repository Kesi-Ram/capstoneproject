import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminQueryKeys, fetchRequestsData } from "../../../api/adminQueries";
import "./request.css";
import RequestDetails from "./requestDetails";


function Requests() {
  const queryClient = useQueryClient();

  // Cache the requests so switching pages does not show a loading screen each time.
  const {
    data: requests = [],
    isPending,
    error: requestsError
  } = useQuery({
    queryKey: adminQueryKeys.requests,
    queryFn: fetchRequestsData,
    staleTime: 30 * 1000
  });
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [saving, setSaving] = useState(false);

  // Count requests according to status
  const countByStatus = (status) => {
    if (status === "all") {
      return requests.length;
    }

    return requests.filter((request) => request.status === status).length;
  };

  // Filter requests by status and search text
  const filteredRequests = requests.filter((request) => {
    const matchesStatus =
      activeTab === "all" || request.status === activeTab;

    const searchText = [
    request.id,
    `REQ-${String(request.id).padStart(6, "0")}`,
    request.control_number,
    request.organization,
    request.name_of_program,
    request.nature_of_activity,
    request.facility,
  ] 
      .join(" ")
      .toLowerCase();

    const matchesSearch = searchText.includes(search.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  function formatDate(datetime) {
    if (!datetime) return "—";

    const date = new Date(datetime.replace(" ", "T"));

    if (Number.isNaN(date.getTime())) return datetime;

    return date.toLocaleString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }


async function updateRequestStatus(id, newStatus, reason = "", controlNumber = "") {
  setSaving(true);

  try {
    const response = await fetch("/api/admin/requests/update_request_status.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      credentials: "include",
      body: JSON.stringify({
        id: id,
        status: newStatus,
        reason: reason,
        controlNumber: controlNumber
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Could not update the request.");
    }

    const updatedFields = {
      status: newStatus
    };

    if (newStatus === "approved") {
      updatedFields.control_number = controlNumber;
      updatedFields.reject_reason = null;
    }

    if (newStatus === "rejected") {
      updatedFields.reject_reason = reason;
    }

    // Update visible list immediately and refresh authoritative data from PHP.
    queryClient.setQueryData(adminQueryKeys.requests, (currentRequests) => {
      if (!currentRequests) {
        return currentRequests;
      }

      return currentRequests.map((item) => {
        if (String(item.id) === String(id)) {
          return { ...item, ...updatedFields };
        }

        return item;
      });
    });

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.requests }),
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard }),
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.schedules })
    ]);

    setSelectedRequest((currentRequest) =>
      currentRequest && String(currentRequest.id) === String(id)
        ? { ...currentRequest, ...updatedFields }
        : currentRequest
    );

    return result;

  } finally {
    setSaving(false);
  }
}

  if (selectedRequest) {
    return (
      <RequestDetails
  request={selectedRequest}
  onBack={() => setSelectedRequest(null)}
onApprove={(id, controlNumber) => {
  return updateRequestStatus(
    id,
    "approved",
    "",
    controlNumber
  );
}}
  onReject={(id, reason) =>
  updateRequestStatus(id, "rejected", reason)
}
saving={saving}
/>
    );
  } 

  if (isPending) return <p>Loading requests...</p>;
  if (requestsError && requests.length === 0) {
    return <p role="alert">{requestsError.message}</p>;
  }

function formatReference(request) {
  if (request.status === "approved" && request.control_number) {
    return request.control_number
  }

  return `REQ-${String(request.id).padStart(6, "0")}`
}

  return (
    <div className="requests-page">
      <div className="requests-header">
        <div>
          <h1>Requests</h1>
          <p>Review and manage facility reservation requests.</p>
        </div>
      </div>

      {requestsError && <p role="alert">{requestsError.message}</p>}

      <div className="requests-toolbar">
        <div className="requests-tabs">
          {["all", "pending", "approved", "rejected"].map((status) => (
            <button
              type="button"
              key={status}
              className={`requests-tab ${
                activeTab === status ? "active" : ""
              }`}
              onClick={() => setActiveTab(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
              <span className="tab-count">{countByStatus(status)}</span>
            </button>
          ))}
        </div>

        <input
          type="search"
          className="requests-search"
          placeholder="Search requests..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="requests-table-container">
        <table className="requests-list-table">
          <thead>
            <tr>
              <th>Reference ID</th>
              <th>Organization</th>
              <th>Activity</th>
              <th>Facility</th>
              <th>Date & Time</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {filteredRequests.map((request) => (
              <tr key={request.id}>
                <td>{formatReference(request)}</td>
                <td>{request.organization}</td>
                <td>{request.name_of_program}</td>
                <td>{request.facility}</td>
                <td>
                  {formatDate(request.start_datetime)}
                  <div className="requests-end-date">
                    to {formatDate(request.end_datetime)}
                  </div>
                </td>
                <td>
                  <span className={`request-badge ${request.status}`}>
                    {request.status}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    className="view-details-btn"
                    onClick={() => setSelectedRequest(request)}
                  >
                    View Details
                  </button>
                </td>
              </tr>
            ))}

            {filteredRequests.length === 0 && (
              <tr>
                <td colSpan="7" className="requests-empty">
                  No matching requests found.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="requests-table-footer">
          Showing {filteredRequests.length} requests
        </div>
      </div>
    </div>
  );
}

export default Requests;