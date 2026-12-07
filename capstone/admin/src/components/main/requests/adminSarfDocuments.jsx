
import { useEffect, useState } from "react";

export default function AdminSarfDocuments({ requestId }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!requestId) {
      setDocuments([]);
      setLoading(false);
      return;
    }

    let active = true;

    async function fetchDocuments() {
      setLoading(true);
      setError("");
      setDocuments([]);

      try {
        const response = await fetch(
          `/api/admin/documents/admin-sarf-documents.php?requestId=${requestId}`,
          { credentials: "include" }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "Failed to load documents."
          );
        }

        if (active) {
          setDocuments(result.documents || []);
        }

      } catch (error) {
        if (active) {
          setError(error.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchDocuments();

    return () => {
      active = false;
    };
  }, [requestId]);

  return (
    <section className="admin-sarf-documents">
      <h3>Uploaded Documents</h3>

      {loading && <p>Loading documents...</p>}

      {error && <p className="error">{error}</p>}

      {!loading && !error && documents.length === 0 && (
        <p>The requester has not uploaded any documents yet.</p>
      )}

      {!loading && !error && documents.map((document) => (
        <div className="admin-document" key={document.id}>
          <div>
            <strong>{document.original_name}</strong>

            <p>
              Status: {document.review_status.replaceAll("_", " ")}
            </p>
          </div>

          <a
            href={`/api/admin/documents/admin-sarf-documents.php?fileId=${document.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="view-document-btn"
          >
            View File
          </a>
        </div>
      ))}
    </section>
  );
}
