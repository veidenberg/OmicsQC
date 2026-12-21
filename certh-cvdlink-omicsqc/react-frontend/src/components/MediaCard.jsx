import React from 'react';

function MediaCard({ title, description, image, onClick, author, version, inputType, outputType }) {
  const fallbackImage = `https://picsum.photos/seed/${encodeURIComponent(title)}/300/180`;

  return (
    <button
      type="button"
      className="model-card"
      onClick={onClick}
      disabled={!onClick}
      aria-label={`Open ${title}`}
    >
      <div className="model-card-media">
        <img src={image ?? fallbackImage} alt="" />
      </div>

      <div className="model-card-body">
        <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
          <h5 className="model-card-title" title={title}>{title}</h5>
          <span className="model-card-version">v{version ?? '-'}</span>
        </div>

        <p className="model-card-description" title={description}>
          {description || 'No description available.'}
        </p>

        <div className="model-card-tags" aria-label="Model input and output types">
          <span title={inputType}>Input: {inputType ?? '-'}</span>
          <span title={outputType}>Output: {outputType ?? '-'}</span>
        </div>

        <p className="model-card-author" title={author}>
          {author ?? 'Unknown author'}
        </p>
      </div>
    </button>
  );
}

export default MediaCard;
