use crate::commands::biomimicry_features::extract_param;

pub fn validate_workload(params: &[String]) -> Result<(), String> {
    for (name, maximum) in [("cell_count", 10_000_u64), ("columns", 1_024_u64)] {
        if let Some(raw) = extract_param(params, name) {
            let value = raw.parse::<u64>().map_err(|_| format!("Invalid {}.", name))?;
            if value == 0 || value > maximum {
                return Err(format!("{} must be between 1 and {}.", name, maximum));
            }
        }
    }
    if extract_param(params, "action").is_some() || extract_param(params, "feature").is_some() {
        return Err("Parameters cannot override the authorized feature/action.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::validate_workload;

    #[test]
    fn workload_is_bounded_before_allocation() {
        for parameter in ["cell_count=18446744073709551615", "cell_count=0", "cell_count=-1", "columns=1025", "action=execute"] {
            assert!(validate_workload(&[parameter.into()]).is_err());
        }
        assert!(validate_workload(&["cell_count=10000".into(), "columns=1".into()]).is_ok());
    }
}
