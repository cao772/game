extends Node3D
## Static identity details at the existing street origin. No gameplay ownership.
## Call setup once after the three venue shells are built. Repeated calls replace
## only this module's geometry; no lights, colliders, timers or process callbacks.

const ASSET_ROOT := "res://art/urban_identity/"
const LAYOUT := ASSET_ROOT + "placements.json"
var _geometry: Node3D


func setup(_materials: Dictionary = {}, _font: Font = null) -> void:
	# Text is baked into original PNGs so Chinese signs need no runtime OS font.
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(LAYOUT))
	if not parsed is Dictionary or not parsed.get("items") is Array:
		push_warning("Urban identity layout unavailable; keeping existing details.")
		return
	if is_instance_valid(_geometry):
		remove_child(_geometry)
		_geometry.queue_free()
	_geometry = Node3D.new()
	_geometry.name = "UrbanIdentityGeometry"
	add_child(_geometry)
	var backing := StandardMaterial3D.new()
	backing.albedo_color = Color("535d59")
	backing.roughness = 0.9
	for entry in parsed["items"]:
		var item: Dictionary = entry
		var id: String = str(item["id"])
		var at: Array = item["at"]
		var dimensions: Array = item["size"]
		var anchor := Node3D.new()
		anchor.name = id
		anchor.position = Vector3(float(at[0]), float(at[1]), float(at[2]))
		anchor.rotation.y = deg_to_rad(float(item["yaw"]))
		_geometry.add_child(anchor)
		var visual := MeshInstance3D.new()
		visual.mesh = load(ASSET_ROOT + id + "_mesh.tres") as Mesh
		visual.material_override = load(ASSET_ROOT + id + "_material.tres") as Material
		visual.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		anchor.add_child(visual)
		if bool(item["backing"]):
			var board := MeshInstance3D.new()
			var box := BoxMesh.new()
			box.size = Vector3(float(dimensions[0]), float(dimensions[1]), 0.035)
			board.mesh = box
			board.material_override = backing
			board.position.z = -0.02
			board.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			anchor.add_child(board)
