extends RefCounted
## Visit-local trial. Only the resident's validated dwell callback supplies time.
## Queries and layout refresh cannot start a trial or consume its budget.

const WorkRules = preload("res://runtime/urban_work_rules.gd")
const TIGHTEN_SECONDS: float = 2.0
const OBSERVE_SECONDS: float = 4.0
const SITES := ["bench", "yard"]
var _site: String = ""
var _phase: String = "idle"
var _started: bool = false
var _elapsed: float = 0.0
var _stations: Dictionary = {
	"bench": {"stage": "empty", "tighten": 0.0, "observe": 0.0},
	"yard": {"stage": "empty", "tighten": 0.0, "observe": 0.0},
}


func reset_visit() -> void:
	_site = ""
	_phase = "idle"
	_started = false
	_elapsed = 0.0
	for site in SITES:
		_stations[site] = {"stage": "empty", "tighten": 0.0, "observe": 0.0}


func begin_dwell(site: String) -> void:
	# The resident calls this once, after real arrival, never on modal resume.
	end_dwell()
	if SITES.has(site):
		_site = site
		_phase = "waiting"


func end_dwell() -> void:
	if not _site.is_empty() and _started:
		if _phase in ["waiting", "tightening"]:
			_stations[_site] = {"stage": "unfastened", "tighten": 0.0, "observe": 0.0}
		elif _phase == "observing":
			_stations[_site]["stage"] = "unchecked"
	_site = ""
	_phase = "idle"
	_started = false
	_elapsed = 0.0


func refresh_layout(view: Dictionary) -> void:
	# Immediate tool/light loss invalidates only unfinished tightening. This is
	# an input consequence, not another attempt and not a time-consuming update.
	if _phase == "tightening" and not _tools_ready(view):
		_phase = "waiting"
		_elapsed = 0.0
		_stations[_site] = {"stage": "unfastened", "tighten": 0.0, "observe": 0.0}


func advance(seconds: float, status: Dictionary, view: Dictionary) -> void:
	if _site.is_empty() or seconds <= 0.0 or not is_finite(seconds):
		return
	refresh_layout(view)
	if not _settled(status) or not _light_ready(view) or _phase == "complete":
		return
	var budget: float = minf(seconds, 0.1)
	if _phase == "waiting":
		if WorkRules.work_site(status, view) != _site:
			return
		_started = true
		_phase = "tightening"
		_elapsed = 0.0
		_stations[_site] = {"stage": "tightening", "tighten": 0.0, "observe": 0.0}
	if _phase == "tightening":
		var used: float = minf(budget, TIGHTEN_SECONDS - _elapsed)
		_elapsed += used
		budget -= used
		_stations[_site]["tighten"] = clampf(_elapsed / TIGHTEN_SECONDS, 0.0, 1.0)
		if _elapsed < TIGHTEN_SECONDS:
			return
		_phase = "observing"
		_elapsed = 0.0
		_stations[_site]["stage"] = "observing"
	if _phase == "observing":
		# The box has no role after tightening. No frame budget is counted twice.
		_elapsed = minf(OBSERVE_SECONDS, _elapsed + budget)
		_stations[_site]["observe"] = clampf(_elapsed / OBSERVE_SECONDS, 0.0, 1.0)
		if _elapsed >= OBSERVE_SECONDS:
			_phase = "complete"
			_stations[_site]["stage"] = "secure"


func snapshot() -> Dictionary:
	return {"active_site": _site, "phase": _phase, "stations": _stations.duplicate(true)}


func is_tightening() -> bool:
	return _phase == "tightening"


func activity(view: Dictionary) -> String:
	if _site.is_empty() or not _started:
		return ""
	match _phase:
		"tightening":
			return "正在紧固夹具里的试片"
		"observing":
			return "试片已夹紧，等灯亮后继续观察" if not _light_ready(view) else "观察夹紧的试片是否滑动，箱子可以借走"
		"complete":
			return "试片夹得稳固，歇一会儿再去下一处"
		"waiting":
			return "试片还没紧固，等照明和工具齐备" if not _tools_ready(view) else "试片还没紧固，准备重新拧紧"
	return ""


func _light_ready(view: Dictionary) -> bool:
	return _site == "yard" or (typeof(view.get("lamp_on")) == TYPE_BOOL and view["lamp_on"])


func _tools_ready(view: Dictionary) -> bool:
	return typeof(view.get("toolbox_anchor")) == TYPE_STRING and view["toolbox_anchor"] == _site and _light_ready(view)


func _settled(status: Dictionary) -> bool:
	return status.get("id") == "workshop_resident" and status.get("phase") == _site and status.get("goal") in WorkRules.PHASES and status.get("goal") != _site and typeof(status.get("moving")) == TYPE_BOOL and not status["moving"] and status.get("blocked") == ""
