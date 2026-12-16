import { useState } from 'react';
import { lookFor, departmentImagePath } from '../../config/departments';

// Department ki gol picture. Picture file na ho (ya na khule) to rang + icon dikhata hai.
// Usage: <DepartmentImage dept={category} className="h-20 w-20" />
function DepartmentImage({ dept, className = 'h-20 w-20', iconSize = 30, src }) {
  const [failed, setFailed] = useState(false);
  const { icon: Icon, color } = lookFor(dept?.slug);
  const url = src || departmentImagePath(dept?.slug);

  if (failed || !dept?.slug) {
    return (
      <span
        aria-hidden="true"
        className={`dept-ph flex shrink-0 items-center justify-center rounded-full ${className}`}
        style={{ backgroundColor: `${color}22`, color }}
      >
        <Icon size={iconSize} />
      </span>
    );
  }
  return (
    <img
      key={url}
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover ${className}`}
    />
  );
}

export default DepartmentImage;
