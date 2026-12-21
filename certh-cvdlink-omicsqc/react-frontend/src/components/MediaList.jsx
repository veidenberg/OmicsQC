import MediaCard from './MediaCard';

function MediaList({ dataList, tableHeaders, onSelect, onDelete }) {
  return (
    <table className='table table-striped table-hover align-middle mx-auto' style={{ maxWidth: '99%' }}>
      <thead className='table-light sticky-top'>
        <tr>
          {/* <th>#</th>
          <th>Submitted At</th>
          <th>File</th>
          <th className="text-center align-middle">Description</th>
          <th className="text-center align-middle">Uploaded by</th>
          <th className="text-center align-middle">Groundtruths</th>
          <th className="text-center align-middle">Action</th> */}
          {tableHeaders.map((v, i) => {
            return (<th className="text-center align-middle" key={i}>{v}</th>)
          })}

        </tr>
      </thead>
      <tbody className='table-group-divider'>
        {dataList.map((s, i) => {
          const uploadDate = s.createdAt ? new Date(s.createdAt).toLocaleString('en-GB') : 'N/A';
          const title = s.title ?? 'N/A';
          const description = s.description ?? 'N/A';
          const uploadedBy = s.uploadedBy ?? 'N/A';
          const groundtruth = s.groundtruthid?.length ?? '-'

          return (
            <tr key={i}>
              <td className="text-center align-middle">{i + 1}</td>
              <td className="text-center align-middle">{uploadDate}</td>
              <td className="text-center align-middle">{title}</td>

              <td className="text-center align-middle">{description}</td>

              <td className="text-center align-middle">{uploadedBy}</td>
              <td className="text-center align-middle">{groundtruth}</td>

              <td className="text-center align-middle">
                <button className="btn btn-loginlogout btn-sm mx-1" onClick={() => onSelect(s)}>
                  <i className='bi bi-eye-fill'></i></button>
                {onDelete && (
                  <button className="btn btn-loginlogout btn-sm mx-1" onClick={() => onDelete(s)}>
                    <i className='bi bi-trash3'></i>
                  </button>
                )}
              </td>

            </tr>)
        })}
      </tbody>
    </table>
  );
}

export default MediaList;
