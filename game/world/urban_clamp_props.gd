extends Node3D
## Display-only trial fixtures, sharing the modern street origin.
## No collision, input, clocks, save state or hand/IK binding. The owner calls
## present() with detached trial state; this module never advances a trial.

const ANCHORS := {"bench": Vector3(17.25, 0.9, 10.25), "yard": Vector3(26.365, 0.935, 20.48)}
const EMPTY := {}
const OPEN_JAW_Z := 0.17
const CLOSED_JAW_Z := 0.045
const PALETTE := {
	"body": "526b72", "steel": "b6b9ad", "wood": "c69c65",
	"paper": "ebe5d3", "ink": "293c40", "track": "34484d",
	"pending": "b18038", "good": "4d8065", "bad": "985a48",
}
var _geometry: Node3D
var _sites: Dictionary = {}
var _materials: Dictionary = {}
var _font: Font


func setup(_shared_materials: Dictionary = {}, font: Font = null) -> void:
	if is_instance_valid(_geometry):
		remove_child(_geometry)
		_geometry.queue_free()
	_sites.clear()
	_materials.clear()
	_font = font
	if _font == null:
		var fallback := SystemFont.new()
		fallback.font_names = PackedStringArray(["Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC", "sans-serif"])
		_font = fallback
	for key in PALETTE:
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(PALETTE[key])
		material.roughness = 0.82
		_materials[key] = material
	_geometry = Node3D.new()
	_geometry.name = "ClampTrialProps"
	add_child(_geometry)
	_build_site("bench", ANCHORS["bench"], 0.0)
	_build_site("yard", ANCHORS["yard"], PI)
	present({})


func _build_site(id: String, at: Vector3, yaw: float) -> void:
	var root := Node3D.new()
	root.name = id + "TrialFixture"
	root.position = at
	root.rotation.y = yaw
	_geometry.add_child(root)
	# 3 mm lift clears the yard board's existing 2 mm raised scratch strips.
	_piece(root, Vector3(0, 0.023, 0), Vector3(0.32, 0.04, 0.62), "body")
	_piece(root, Vector3(0, 0.046, 0.10), Vector3(0.09, 0.006, 0.36), "track")
	_piece(root, Vector3(0, 0.093, -0.125), Vector3(0.28, 0.10, 0.05), "steel")
	var jaw := _piece(root, Vector3(0, 0.093, OPEN_JAW_Z), Vector3(0.28, 0.10, 0.05), "steel")
	# Fixed sample stays on the base: both jaws touch its Z ends when closed.
	_piece(root, Vector3(0, 0.0655, -0.04), Vector3(0.18, 0.045, 0.12), "wood")
	_piece(root, Vector3(-0.035, 0.089, -0.04), Vector3(0.003, 0.002, 0.10), "pending")
	_piece(root, Vector3(0.04, 0.089, -0.04), Vector3(0.003, 0.002, 0.10), "pending")
	_piece(root, Vector3(0, 0.093, 0.265), Vector3(0.075, 0.10, 0.04), "body")
	# Unit-length rod is scaled by present(), never rebuilt.
	var screw := _piece(root, Vector3(0, 0.10, 0.225), Vector3(0.022, 0.022, 1), "steel")
	var handle := _piece(root, Vector3(0, 0.10, 0.285), Vector3(0.10, 0.016, 0.016), "steel")
	_piece(root, Vector3(-0.13, 0.104, -0.30), Vector3(0.012, 0.122, 0.012), "steel")
	_piece(root, Vector3(0.13, 0.104, -0.30), Vector3(0.012, 0.122, 0.012), "steel")
	_piece(root, Vector3(0, 0.245, -0.30), Vector3(0.30, 0.16, 0.012), "paper")
	_label(root, "试夹", Vector3(0, 0.297, -0.293), 22, 0.0012)
	var label := _label(root, "未试夹", Vector3(0, 0.245, -0.293), 32, 0.00155)
	var hint_label := _label(root, "", Vector3(0, 0.193, -0.293), 20, 0.0011)
	_piece(root, Vector3(0, 0.15, -0.30), Vector3(0.28, 0.012, 0.012), "track")
	var fill := _piece(root, Vector3(0, 0.15, -0.293), Vector3(0.28, 0.012, 0.003), "pending")
	# A physical result glyph supplements wording/color. Cross / two strokes /
	# check are mutually exclusive; none is a gameplay reward or inventory item.
	var cross := Node3D.new()
	root.add_child(cross)
	var cross_a := _piece(cross, Vector3(-0.10, 0.295, -0.291), Vector3(0.05, 0.008, 0.003), "bad")
	cross_a.rotation.z = PI * 0.25
	var cross_b := _piece(cross, Vector3(-0.10, 0.295, -0.291), Vector3(0.05, 0.008, 0.003), "bad")
	cross_b.rotation.z = -PI * 0.25
	var pending := Node3D.new()
	root.add_child(pending)
	_piece(pending, Vector3(-0.112, 0.295, -0.291), Vector3(0.008, 0.035, 0.003), "pending")
	_piece(pending, Vector3(-0.088, 0.295, -0.291), Vector3(0.008, 0.035, 0.003), "pending")
	var check := Node3D.new()
	root.add_child(check)
	var check_a := _piece(check, Vector3(-0.113, 0.294, -0.291), Vector3(0.025, 0.008, 0.003), "good")
	check_a.rotation.z = -PI * 0.25
	var check_b := _piece(check, Vector3(-0.090, 0.300, -0.291), Vector3(0.05, 0.008, 0.003), "good")
	check_b.rotation.z = PI * 0.25
	_sites[id] = {"jaw": jaw, "screw": screw, "handle": handle, "label": label,
		"hint": hint_label, "fill": fill, "cross": cross, "pending": pending, "check": check}


func present(snapshot: Dictionary) -> void:
	# Read the owner's stations contract. No active-site inference, clock or RNG.
	var stations: Dictionary = snapshot.get("stations", EMPTY)
	for id in _sites:
		var state: Dictionary = stations.get(id, EMPTY)
		_present_site(_sites[id], state)


func _present_site(site: Dictionary, state: Dictionary) -> void:
	var stage: String = str(state.get("stage", "empty"))
	var tighten: float = float(state.get("tighten", 0.0))
	var observe: float = float(state.get("observe", 0.0))
	if not is_finite(tighten):
		tighten = 0.0
	if not is_finite(observe):
		observe = 0.0
	tighten = clampf(tighten, 0.0, 1.0)
	observe = clampf(observe, 0.0, 1.0)
	var tightening: bool = stage == "tightening"
	var observing: bool = stage == "observing"
	var closed: bool = observing or stage == "unchecked" or stage == "secure"
	var closure: float = tighten if tightening else (1.0 if closed else 0.0)
	var jaw_z: float = lerpf(OPEN_JAW_Z, CLOSED_JAW_Z, closure)
	var jaw: MeshInstance3D = site["jaw"]
	jaw.position.z = jaw_z
	var screw: MeshInstance3D = site["screw"]
	screw.position.z = (jaw_z + 0.025 + 0.285) * 0.5
	screw.scale.z = 0.285 - (jaw_z + 0.025)
	var handle: MeshInstance3D = site["handle"]
	handle.rotation.z = closure * TAU
	var text: String = "未试夹"
	match stage:
		"tightening":
			text = "紧固中"
		"observing":
			text = "已夹紧"
		"unfastened":
			text = "未紧固"
		"unchecked":
			text = "未查完"
		"secure":
			text = "稳固"
	var label: Label3D = site["label"]
	if label.text != text:
		label.text = text
	var hint_label: Label3D = site["hint"]
	var hint_text: String = "箱可借走" if observing else ("需工具箱" if tightening else "")
	if hint_label.text != hint_text:
		hint_label.text = hint_text
	# Incomplete observation retains its measured fraction after departure.
	# No animation or extra paused flag is inferred from the actor's phase.
	var progress: float = tighten if tightening else (observe if closed else 0.0)
	var fill: MeshInstance3D = site["fill"]
	fill.visible = progress > 0.0
	fill.scale.x = maxf(progress, 0.001)
	fill.position.x = -0.14 + 0.14 * progress
	fill.material_override = _materials["good"] if stage == "secure" else _materials["pending"]
	site["cross"].visible = stage == "unfastened"
	site["pending"].visible = stage == "unchecked"
	site["check"].visible = stage == "secure"


func _piece(parent: Node3D, at: Vector3, size: Vector3, material: String) -> MeshInstance3D:
	var visual := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	visual.mesh = mesh
	visual.material_override = _materials[material]
	visual.position = at
	visual.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(visual)
	return visual


func _label(parent: Node3D, text: String, at: Vector3, size: int, pixel: float) -> Label3D:
	var label := Label3D.new()
	label.text = text
	label.font = _font
	label.font_size = size
	label.pixel_size = pixel
	label.outline_size = 0
	label.modulate = Color("293c40")
	label.position = at
	label.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(label)
	return label
