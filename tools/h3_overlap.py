import pandas as pd
import h3
from shapely.geometry import Polygon
import warnings

warnings.filterwarnings("ignore", category=RuntimeWarning)

CSV_PREFIX = r"F:\.apiglio_data\gis_data\om_h3\h3_land_ratio_"
OUT_PATH = r"F:\.apiglio_data\gis_data\om_h3\h3_color_"
MAX_RES = 4

def get_color(ratio, lower=0.09, upper=0.91):
    if ratio >= upper: return 0  # 陆地
    elif ratio <= lower: return 1  # 海洋
    else: return 2  # 边缘

def get_h3_polygon(cell):
    """将 H3 边界转为 Shapely Polygon，用于面积重叠计算"""
    boundary = h3.cell_to_boundary(cell)
    # 转换为 (lng, lat) 格式
    coords = [(lng, lat) for lat, lng in boundary]
    return Polygon(coords)

def process_all_levels():
    print("开始处理各层级颜色...")
    
    prev_layer_data = {}  # {h3_index: {"color": color, "poly": Polygon}}

    for res in range(MAX_RES + 1):
        csv_path = f"{CSV_PREFIX}{res}.csv"
        print(f"\n处理 {csv_path} ...")
        
        try:
            df = pd.read_csv(csv_path)
        except FileNotFoundError:
            print(f"文件 {csv_path} 不存在，跳过。")
            continue

        # 1. 计算当前层的初始颜色
        df['color'] = df['land_ratio'].apply(get_color)
        current_layer_data = {}

        for idx, row in df.iterrows():
            cell = row['h3_index']
            initial_color = row['color']
            
            if res == 0:
                final_color = initial_color
            else:
                # 获取当前格网的中心点和多边形
                lat_c, lng_c = h3.cell_to_latlng(cell)
                
                # 使用 H3 原生 API 获取相邻的父级（因为 H3 是严格嵌套的）
                parent = h3.latlng_to_cell(lat_c, lng_c, res - 1)
                
                # 找潜在的第二个父级（如果有跨边界的情况）
                neighbors = h3.grid_disk(parent, 1)
                candidate_parents = [p for p in neighbors if h3.get_resolution(p) == res - 1]
                
                cell_poly = get_h3_polygon(cell)
                max_overlap_area = 0
                best_parent = parent

                # 遍历最多 2 个或 3 个可能的父级，找到覆盖面积最大的那个
                for p in candidate_parents:
                    if p in prev_layer_data:
                        parent_poly = prev_layer_data[p]["poly"]
                        try:
                            overlap_area = cell_poly.intersection(parent_poly).area
                            if overlap_area > max_overlap_area:
                                max_overlap_area = overlap_area
                                best_parent = p
                        except Exception:
                            pass
                
                # 获取最佳父级的颜色
                parent_color = prev_layer_data.get(best_parent, {}).get("color", 2)
                
                if parent_color in (0, 1):
                    # 完全被纯色父级覆盖，直接渲染为透明/跳过
                    final_color = -1
                else:
                    # 如果父级是边缘（2），则使用当前格网的比例颜色
                    # 但为了平滑，如果当前格网也受纯色格网影响，可以在这里做颜色混合
                    final_color = initial_color
            
            current_layer_data[cell] = {
                "color": final_color,
                "poly": get_h3_polygon(cell) if final_color == 2 else None
            }
            df.at[idx, 'color'] = final_color

        out_path = f"{OUT_PATH}{res}.csv"
        df.to_csv(out_path, index=False)
        print(f"已保存: {out_path} (共 {len(df)} 行)")
        
        prev_layer_data = current_layer_data

if __name__ == "__main__":
    process_all_levels()