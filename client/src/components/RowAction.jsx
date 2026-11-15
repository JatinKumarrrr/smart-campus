import { IconButton, Tooltip } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

// An icon button in a table row. `label` is both the tooltip and the accessible name
// ("Edit block 32"). A disabled button shows `disabledReason` as its tooltip instead.
// With `to`, it is a link to that page.
export default function RowAction({
  label,
  icon,
  onClick,
  to,
  disabled = false,
  disabledReason,
  color,
}) {
  const linkProps = to ? { component: RouterLink, to } : {};
  const button = (
    <IconButton
      size="small"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      color={color}
      {...linkProps}
    >
      {icon}
    </IconButton>
  );
  const title = disabled && disabledReason ? disabledReason : label;
  // A disabled button gets no mouse events, so the tooltip sits on a wrapper.
  return <Tooltip title={title}>{disabled ? <span>{button}</span> : button}</Tooltip>;
}
