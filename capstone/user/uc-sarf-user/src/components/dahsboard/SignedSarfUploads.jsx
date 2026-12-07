
import { useEffect, useRef, useState } from "react";

export default function SignedSarfUpload({ request }) {
  const [files, setFiles] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const fileInput = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadUploads() {
      setLoading(true);

      try {
        const response = await fetch(
          `/api/requester/documents/upload_signed_sarf.php?requestId=${request.id}`,
          { credentials: "include" }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Could not load documents.");
        }

        if (active) {
          setUploads(result.uploads || []);
        }
      } catch (error) {
        if (active) {
          setMessage(error.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadUploads();

    return () => {
      active = false;
    };
  }, [request.id]);

  
function handleFileSelection(event) {
  const selectedFiles = Array.from(event.target.files || []);
  const updatedFiles = [...files];

  for (const file of selectedFiles) {
    const alreadySelected = updatedFiles.some((existingFile) => {
      return (
        existingFile.name === file.name &&
        existingFile.size === file.size &&
        existingFile.lastModified === file.lastModified
      );
    });

    if (!alreadySelected) {
      updatedFiles.push(file);
    }
  }

  if (updatedFiles.length > 5) {
    setMessage("You can select a maximum of 5 files per upload.");
    event.target.value = "";
    return;
  }

  setFiles(updatedFiles);
  setMessage("");
  event.target.value = "";
}


  async function handleUpload(event) {
    event.preventDefault();

    if (files.length === 0 || uploading) {
      return;
    }

    if (files.length > 5) {
      setMessage("You can upload up to 5 files at once.");
      return;
    }

    const formData = new FormData();

    formData.append("requestId", String(request.id));

    for (const file of files) {
      formData.append("signedSarfFiles[]", file);
    }

    setUploading(true);
    setMessage("");

    try {
      const response = await fetch("/api/requester/documents/upload_signed_sarf.php", {
        method: "POST",
        credentials: "include",
        body: formData
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Upload failed.");
      }

      setUploads((previous) => [
        ...(result.uploads || []),
        ...previous
      ]);

      setFiles([]);

      if (fileInput.current) {
        fileInput.current.value = "";
      }

      setMessage("Files uploaded successfully.");

    } catch (error) {
      setMessage(error.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="signed-upload box">
      <h2>Upload Signed SARF</h2>

      <p>
        Upload your completed SARF containing the required
        physical signatures. You may select multiple files.
      </p>

      {loading ? (
        <p>Loading uploaded documents...</p>
      ) : (
        <>
          {uploads.length > 0 && (
            <div className="signed-upload-status">
              <h3>Uploaded Documents</h3>

              <ul>
                {uploads.map((upload) => (
                  <li key={upload.id}>
                    <strong>{upload.original_name}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {request.status === "pending" && (
            <form onSubmit={handleUpload}>

<label htmlFor="signedSarfFiles">
  Select Documents (PDF, JPG, PNG)
</label>

<input
  ref={fileInput}
  id="signedSarfFiles"
  type="file"
  accept=".pdf,.jpg,.jpeg,.png"
  multiple
  onChange={handleFileSelection}
/>

<small>Maximum 5 files per upload, 10 MB each.</small>

{files.length > 0 && (
  <div className="selected-files">
    <strong>Selected Files ({files.length}/5)</strong>

    {files.map((file, index) => (
      <div className="selected-file" key={index}>
        <span>{file.name}</span>

        <button
          type="button"
          onClick={() => {
            setFiles(files.filter((_, i) => i !== index));
          }}
          disabled={uploading}
        >
          ×
        </button>
      </div>
    ))}
  </div>
)}


              <button
                className="btn"
                type="submit"
                disabled={files.length === 0 || uploading}
              >
                {uploading
                  ? "Uploading..."
                  : `Upload ${files.length || ""} File(s)`}
              </button>
            </form>
          )}
        </>
      )}

      {message && <p role="status">{message}</p>}
    </section>
  );
}
